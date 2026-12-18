import crypto from 'node:crypto';
import { Router } from 'express';
import type { AppConfig } from '../config';
import type { GeminiAssistant } from '../lib/gemini';
import { buildSearchQuery, FaqMatcher } from '../lib/matcher';
import type { JsonStore } from '../lib/store';
import { chatSchema } from '../lib/validate';
import type { ChatLog, ChatResponse, ChatSource, Faq, MatchResult } from '../types';

const NO_ANSWER_TEXT =
  'I could not find a verified answer to that question in our FAQ knowledge base.\n\nTry asking in a different way, or email our support team at support@smartfaq.ai. A person will help you.';

const EMPTY_DB_TEXT =
  'The FAQ knowledge base is empty right now, so I have no verified answer to share.\n\nAn administrator can add FAQs in the admin dashboard. For urgent help, email support@smartfaq.ai.';

const GEMINI_CANDIDATE_COUNT = 6;

function uniqueQuestions(questions: string[], limit: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const question of questions) {
    const key = question.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(question.trim());
    if (result.length >= limit) break;
  }
  return result;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function createChatRouter(store: JsonStore, config: AppConfig, gemini: GeminiAssistant | null): Router {
  const router = Router();

  router.post('/', async (req, res) => {
    const startedAt = Date.now();
    const body = chatSchema.parse(req.body);
    const message = body.message;
    const sessionId = body.sessionId ?? crypto.randomUUID();
    const history = body.history ?? [];
    const logId = crypto.randomUUID();

    const settings = await store.getSettings();
    const faqs = await store.listFaqs();

    const respond = async (payload: Omit<ChatResponse, 'id' | 'sessionId' | 'processingMs'>, log: Omit<ChatLog, 'id' | 'sessionId' | 'question' | 'createdAt' | 'processingMs'>) => {
      const processingMs = Math.max(1, Date.now() - startedAt);
      const fullLog: ChatLog = {
        id: logId,
        sessionId,
        question: message,
        createdAt: new Date().toISOString(),
        processingMs,
        ...log,
      };
      try {
        await store.addChat(fullLog);
      } catch (error) {
        console.error('[chat] Could not save chat log:', error instanceof Error ? error.message : 'unknown error');
      }
      const response: ChatResponse = { id: logId, sessionId, processingMs, ...payload };
      res.json(response);
    };

    if (faqs.length === 0) {
      await respond(
        {
          answer: EMPTY_DB_TEXT,
          answered: false,
          source: 'none',
          confidence: 0,
          matchedFaq: null,
          matches: [],
          suggestedQuestions: [],
          followUps: [],
          gemini: { enabled: Boolean(gemini), used: false, fallback: false },
        },
        {
          answer: EMPTY_DB_TEXT,
          answered: false,
          source: 'none',
          matchedFaqId: null,
          matchedQuestion: null,
          category: null,
          confidence: 0,
        },
      );
      return;
    }

    // Local NLP matching. Follow-up questions are matched together with the previous user question.
    const searchQuery = buildSearchQuery(message, history);
    const matcher = new FaqMatcher(faqs);
    const ranked = matcher.match(searchQuery);
    const top = ranked[0];
    const threshold = settings.confidenceThreshold;
    const assistThreshold = Math.max(config.geminiAssistThreshold, threshold);

    let selected: MatchResult | null = null;
    let answer = '';
    let source: ChatSource = 'none';
    let confidence = top ? top.score : 0;
    let geminiFallback = false;

    const useLocal = (match: MatchResult) => {
      selected = match;
      answer = match.faq.answer;
      source = 'nlp';
      confidence = match.score;
    };

    if (top && top.score >= threshold && (!gemini || top.score >= assistThreshold)) {
      useLocal(top);
    }

    let askedGemini = false;
    if (!selected && gemini) {
      askedGemini = true;
      const candidates = ranked.slice(0, GEMINI_CANDIDATE_COUNT).map((match) => ({
        faqId: match.faq.id,
        question: match.faq.question,
        category: match.faq.category,
        answer: match.faq.answer,
      }));
      try {
        const suggestion = await gemini.assist({ question: message, history: history.slice(-6), candidates });
        if (suggestion.faqId) {
          const chosen = ranked.find((match) => match.faq.id === suggestion.faqId);
          if (chosen) {
            selected = chosen;
            source = 'gemini';
            confidence = clamp01(Math.max(chosen.score, suggestion.confidence));
            answer =
              suggestion.answer.length >= 15 && suggestion.answer.length <= 4000
                ? suggestion.answer
                : chosen.faq.answer;
          } else {
            geminiFallback = true;
          }
        } else {
          geminiFallback = true;
        }
      } catch (error) {
        geminiFallback = true;
        console.error('[chat] Gemini assistance failed, using local fallback:', error instanceof Error ? error.message : 'unknown error');
      }
    }

    // Local fallback when Gemini is unavailable, fails, or finds no source.
    if (!selected && top && top.score >= threshold) {
      useLocal(top);
    }

    const selectedMatch: MatchResult | null = selected;
    const matchedFaq: Faq | null = selectedMatch ? selectedMatch.faq : null;
    if (!matchedFaq) {
      answer = NO_ANSWER_TEXT;
      confidence = top ? top.score : 0;
    }

    // Suggested questions and follow-ups come only from the verified FAQ list.
    let suggestedQuestions: string[] = [];
    let followUps: string[] = [];
    if (matchedFaq) {
      followUps = uniqueQuestions(
        faqs.filter((faq) => faq.category === matchedFaq.category && faq.id !== matchedFaq.id).map((faq) => faq.question),
        3,
      );
      const rankedOthers = ranked.filter((match) => match.faq.id !== matchedFaq.id).map((match) => match.faq.question);
      suggestedQuestions = uniqueQuestions([...rankedOthers, ...followUps], 3);
    } else {
      suggestedQuestions = uniqueQuestions(
        ranked
          .filter((match) => match.score >= 0.08)
          .slice(0, 3)
          .map((match) => match.faq.question),
        3,
      );
      if (suggestedQuestions.length < 3) {
        const starters = await store.getSuggestionQuestions(6);
        suggestedQuestions = uniqueQuestions([...suggestedQuestions, ...starters.map((item) => item.question)], 3);
      }
    }

    await respond(
      {
        answer,
        answered: Boolean(matchedFaq),
        source,
        confidence: round(confidence),
        matchedFaq: matchedFaq ? { id: matchedFaq.id, question: matchedFaq.question, category: matchedFaq.category } : null,
        matches: ranked.slice(0, 4).map((match) => ({
          faqId: match.faq.id,
          question: match.faq.question,
          category: match.faq.category,
          score: match.score,
        })),
        suggestedQuestions,
        followUps,
        gemini: {
          enabled: Boolean(gemini),
          used: source === 'gemini',
          fallback: askedGemini && geminiFallback,
        },
      },
      {
        answer,
        answered: Boolean(matchedFaq),
        source,
        matchedFaqId: matchedFaq ? matchedFaq.id : null,
        matchedQuestion: matchedFaq ? matchedFaq.question : null,
        category: matchedFaq ? matchedFaq.category : null,
        confidence: round(confidence),
      },
    );
  });

  return router;
}
