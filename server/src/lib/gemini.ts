import { GoogleGenAI } from '@google/genai';
import type { ChatHistoryItem } from '../types';

export interface GeminiCandidate {
  faqId: string;
  question: string;
  category: string;
  answer: string;
}

export interface GeminiAssistInput {
  question: string;
  history: ChatHistoryItem[];
  candidates: GeminiCandidate[];
}

export interface GeminiAssistResult {
  /** `null` means the model found no FAQ that answers the question. */
  faqId: string | null;
  answer: string;
  confidence: number;
}

export interface GeminiAssistant {
  readonly model: string;
  assist(input: GeminiAssistInput): Promise<GeminiAssistResult>;
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    faq_id: { type: 'string' },
    answer: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: ['faq_id', 'answer', 'confidence'],
} as const;

const SYSTEM_INSTRUCTION = [
  'You are the SmartFAQ AI answer assistant.',
  'You must answer ONLY from the FAQ candidates given by the user.',
  'Pick the single candidate that best answers the visitor question.',
  'If the question is a follow-up, use the conversation history only to understand what the visitor means.',
  'Never add facts, numbers, prices, links, or promises that are not in the chosen candidate answer.',
  'Write a clear, friendly answer in the same language as the visitor question.',
  'Set faq_id to the exact id of the candidate you used, or "none" if no candidate answers the question.',
  'If you set faq_id to "none", return an empty answer and confidence 0.',
  'Set confidence between 0 and 1 for how well the candidate answers the question.',
  'Return only JSON that matches the schema.',
].join(' ');

/** Build the user prompt sent to Gemini. Only the listed FAQs are visible to the model. */
export function buildGeminiPrompt(input: GeminiAssistInput): string {
  const recentHistory = input.history.slice(-6);
  const historyText =
    recentHistory.length > 0
      ? recentHistory
          .map((item) => `${item.role === 'user' ? 'Visitor' : 'Assistant'}: ${item.content.slice(0, 600)}`)
          .join('\n')
      : '(no earlier messages)';

  const candidatesText = input.candidates
    .map((candidate, index) => {
      const answer = candidate.answer.length > 1800 ? `${candidate.answer.slice(0, 1800)}...` : candidate.answer;
      return [
        `Candidate ${index + 1}`,
        `faq_id: ${candidate.faqId}`,
        `category: ${candidate.category}`,
        `question: ${candidate.question}`,
        `answer: ${answer}`,
      ].join('\n');
    })
    .join('\n\n');

  return [
    'Conversation history (oldest first):',
    historyText,
    '',
    'FAQ candidates:',
    candidatesText,
    '',
    `Visitor question: ${input.question}`,
    '',
    'Choose one candidate, or "none". Reply with JSON only.',
  ].join('\n');
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Gemini request timed out.')), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Parse and validate the JSON returned by Gemini. Returns null for unusable output. */
export function parseGeminiOutput(output: string | undefined, allowedFaqIds: Set<string>): GeminiAssistResult | null {
  if (!output) return null;
  let text = output.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  if (fenced) text = fenced[1].trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (typeof record.faq_id !== 'string' || record.faq_id.trim() === '') return null;
  const rawId = record.faq_id.trim();
  const answer = typeof record.answer === 'string' ? record.answer.trim() : '';
  let confidence = typeof record.confidence === 'number' ? record.confidence : Number(record.confidence);
  if (!Number.isFinite(confidence)) confidence = 0;
  if (confidence > 1 && confidence <= 100) confidence = confidence / 100;
  confidence = Math.max(0, Math.min(1, confidence));

  if (rawId.toLowerCase() === 'none') {
    return { faqId: null, answer: '', confidence: 0 };
  }
  if (!allowedFaqIds.has(rawId)) return null;
  return { faqId: rawId, answer, confidence };
}

/** Create the Gemini assistant. Returns null when no API key is configured. */
export function createGeminiAssistant(apiKey: string, model: string, timeoutMs = 15000): GeminiAssistant | null {
  const key = apiKey.trim();
  if (!key) return null;
  const ai = new GoogleGenAI({ apiKey: key });

  return {
    model,
    async assist(input: GeminiAssistInput): Promise<GeminiAssistResult> {
      const interaction = await withTimeout(
        ai.interactions.create({
          model,
          system_instruction: SYSTEM_INSTRUCTION,
          input: buildGeminiPrompt(input),
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: RESPONSE_SCHEMA,
          },
        }),
        timeoutMs,
      );
      const allowed = new Set(input.candidates.map((candidate) => candidate.faqId));
      const parsed = parseGeminiOutput(interaction.output_text, allowed);
      if (!parsed) throw new Error('Gemini returned an invalid or uncited response.');
      return parsed;
    },
  };
}
