import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  BrainCircuit,
  Check,
  Copy,
  Lightbulb,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { btnGhost, btnSecondary, cardBase, iconButton, Spinner } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';
import { cx } from '../lib/format';
import type { ChatRole, ChatSource, MatchedFaq, Suggestion } from '../types';

const STORAGE_KEY = 'smartfaq_chat_v1';
const MAX_MESSAGE_LENGTH = 500;

interface UiMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  source?: ChatSource;
  confidence?: number;
  matchedFaq?: MatchedFaq | null;
  followUps?: string[];
  answered?: boolean;
  error?: boolean;
}

interface StoredChat {
  sessionId: string;
  messages: UiMessage[];
}

const FALLBACK_STARTERS: Suggestion[] = [
  { id: 's1', question: 'How much does SmartFAQ AI cost?', category: 'Pricing' },
  { id: 's2', question: 'How do I create a SmartFAQ AI account?', category: 'Accounts' },
  { id: 's3', question: 'I forgot my password. How do I reset it?', category: 'Password Recovery' },
  { id: 's4', question: 'How do I install the chat widget on my website?', category: 'Technical Support' },
  { id: 's5', question: 'How is my data protected?', category: 'Security' },
  { id: 's6', question: 'What is included in the Growth plan?', category: 'Pricing' },
];

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isUiMessage(value: unknown): value is UiMessage {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<UiMessage>;
  return (
    typeof item.id === 'string' &&
    (item.role === 'user' || item.role === 'assistant') &&
    typeof item.content === 'string' &&
    typeof item.createdAt === 'string'
  );
}

function loadStoredChat(): StoredChat {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredChat>;
      if (typeof parsed.sessionId === 'string' && Array.isArray(parsed.messages)) {
        return { sessionId: parsed.sessionId, messages: parsed.messages.filter(isUiMessage).slice(-100) };
      }
    }
  } catch {
    // Corrupt or blocked storage: start a fresh conversation.
  }
  return { sessionId: makeId(), messages: [] };
}

// ------------------------------------------------- Web Speech API (voice input)

interface SpeechResultLike {
  isFinal: boolean;
  0?: { transcript?: string };
  length: number;
}
interface SpeechEventLike {
  results: { length: number; [index: number]: SpeechResultLike | undefined };
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const speechWindow = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition ?? null;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the selection method below.
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

function SourcePill({ source, answered }: { source?: ChatSource; answered?: boolean }) {
  if (!answered) return null;
  if (source === 'gemini') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        Gemini-assisted · Verified FAQ
      </span>
    );
  }
  if (source === 'nlp') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Verified FAQ
      </span>
    );
  }
  return null;
}

export default function Chat() {
  const initialRef = useRef<StoredChat | null>(null);
  if (initialRef.current === null) initialRef.current = loadStoredChat();

  const [messages, setMessages] = useState<UiMessage[]>(initialRef.current.messages);
  const [sessionId, setSessionId] = useState<string>(initialRef.current.sessionId);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [starters, setStarters] = useState<Suggestion[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesRef = useRef(messages);
  const sendingRef = useRef(false);
  const initialQueryHandled = useRef(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Save chat history and session id so the conversation survives a page reload.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionId, messages: messages.slice(-100) }));
    } catch {
      // Storage may be full or blocked. The chat still works for this page view.
    }
  }, [messages, sessionId]);

  useEffect(() => {
    let cancelled = false;
    api
      .suggestions()
      .then((items) => {
        if (!cancelled) setStarters(items);
      })
      .catch(() => {
        // The fallback starter list is shown instead.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      try {
        recognition.stop();
      } catch {
        // Ignore: the recognizer already ended.
      }
    }
    setListening(false);
  }, []);

  const sendMessage = useCallback(
    async (raw: string, replaceFromIndex?: number) => {
      const text = raw.trim();
      if (!text || sendingRef.current) return;
      if (text.length > MAX_MESSAGE_LENGTH) {
        toast(`Questions can be up to ${MAX_MESSAGE_LENGTH} characters long.`, 'error');
        return;
      }
      stopListening();
      sendingRef.current = true;
      setLoading(true);

      const current = messagesRef.current;
      const base = replaceFromIndex !== undefined ? current.slice(0, replaceFromIndex) : current;
      const history = base
        .filter((message) => !message.error)
        .slice(-8)
        .map((message) => ({ role: message.role, content: message.content.slice(0, 1500) }));

      const userMessage: UiMessage = {
        id: makeId(),
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };
      setMessages([...base, userMessage]);
      setInput('');
      if (inputRef.current) inputRef.current.style.height = 'auto';

      try {
        const result = await api.chat({ message: text, sessionId, history });
        const botMessage: UiMessage = {
          id: result.id || makeId(),
          role: 'assistant',
          content: result.answer,
          createdAt: new Date().toISOString(),
          source: result.source,
          confidence: result.confidence,
          matchedFaq: result.matchedFaq,
          followUps: result.followUps,
          answered: result.answered,
          error: false,
        };
        setMessages([...base, userMessage, botMessage].slice(-100));
      } catch (error) {
        const message =
          error instanceof ApiError ? error.message : 'Something went wrong while getting your answer. Please try again.';
        const errorMessage: UiMessage = {
          id: makeId(),
          role: 'assistant',
          content: message,
          createdAt: new Date().toISOString(),
          error: true,
        };
        setMessages([...base, userMessage, errorMessage].slice(-100));
      } finally {
        sendingRef.current = false;
        setLoading(false);
        inputRef.current?.focus();
      }
    },
    [sessionId, stopListening, toast],
  );

  // A question passed from the landing page ( /chat?q=... ) is sent automatically.
  useEffect(() => {
    const question = searchParams.get('q');
    if (!question || initialQueryHandled.current) return;
    initialQueryHandled.current = true;
    setSearchParams({}, { replace: true });
    void sendMessage(question);
  }, [searchParams, setSearchParams, sendMessage]);

  const retryLast = useCallback(() => {
    if (sendingRef.current) return;
    const current = messagesRef.current;
    for (let index = current.length - 1; index >= 0; index -= 1) {
      const message = current[index];
      if (message.role === 'user') {
        void sendMessage(message.content, index);
        return;
      }
    }
  }, [sendMessage]);

  const clearConversation = useCallback(() => {
    if (sendingRef.current) return;
    stopListening();
    setMessages([]);
    setSessionId(makeId());
    setInput('');
    setCopiedId(null);
    if (inputRef.current) inputRef.current.style.height = 'auto';
    toast('Conversation cleared. Ask a new question any time.', 'info');
    inputRef.current?.focus();
  }, [stopListening, toast]);

  const toggleVoice = useCallback(() => {
    if (listening) {
      stopListening();
      return;
    }
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      toast('Voice input is not supported in this browser. Try Chrome, Edge, or Safari.', 'info');
      return;
    }
    if (sendingRef.current) return;
    try {
      const recognition = new Recognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        let transcript = '';
        for (let index = 0; index < event.results.length; index += 1) {
          const piece = event.results[index]?.[0]?.transcript ?? '';
          transcript += `${piece} `;
        }
        transcript = transcript.trim();
        if (!transcript) return;
        setInput((previous) => (previous.trim() ? `${previous.trim()} ${transcript}` : transcript).slice(0, MAX_MESSAGE_LENGTH));
        inputRef.current?.focus();
      };
      recognition.onerror = (event) => {
        recognitionRef.current = null;
        setListening(false);
        const code = event.error ?? '';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          toast('Microphone access was blocked. Allow the microphone in your browser and try again.', 'error');
        } else if (code === 'no-speech') {
          toast('No speech was detected. Tap the microphone and try again.', 'info');
        } else if (code !== 'aborted') {
          toast('Voice input stopped. Please try again.', 'info');
        }
      };
      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      toast('Voice input could not start. Please try again.', 'error');
    }
  }, [listening, stopListening, toast]);

  const copyAnswer = useCallback(
    async (message: UiMessage) => {
      const ok = await copyText(message.content);
      if (!ok) {
        toast('Could not copy automatically. Select the answer text and copy it.', 'error');
        return;
      }
      setCopiedId(message.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === message.id ? null : current));
      }, 2000);
      toast('Answer copied to clipboard.', 'success');
    },
    [toast],
  );

  const handleInputChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value.slice(0, MAX_MESSAGE_LENGTH));
    const element = event.target;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 128)}px`;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  };

  const starterList = starters.length > 0 ? starters : FALLBACK_STARTERS;
  const lastMessageIndex = messages.length - 1;

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-hidden bg-slate-50 dark:bg-navy-950">
      <div className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-brand-300/25 blur-3xl dark:bg-brand-700/20" aria-hidden="true" />

      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-navy-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <span className="hidden rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-500 sm:inline-flex dark:border-white/10 dark:text-slate-400">
              AI FAQ assistant
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <Link to="/" className={cx(btnGhost, 'px-2.5')} aria-label="Back to home" title="Back to home">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Home</span>
            </Link>
            <Link to="/admin/login" className={cx(btnSecondary, 'px-3 py-2 text-xs sm:text-sm')}>
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-5 px-3 py-4 sm:px-6 sm:py-5 lg:grid-cols-[minmax(0,1fr)_310px] lg:gap-6">
        {/* Chat card */}
        <section
          className={cx(cardBase, 'flex h-[calc(100dvh-7.25rem)] min-h-[520px] flex-col overflow-hidden')}
          aria-label="Chat with SmartFAQ AI"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-gradient text-white shadow-lg shadow-brand-600/25">
                <Bot className="h-5 w-5" aria-hidden="true" />
                <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-navy-900" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate font-display text-sm font-bold text-slate-900 sm:text-base dark:text-white">SmartFAQ Assistant</h1>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {loading ? 'Searching verified FAQs...' : 'Answers come only from our verified FAQ knowledge base'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearConversation}
              disabled={loading || messages.length === 0}
              className={cx(btnGhost, 'shrink-0 px-2.5 py-2 text-xs sm:text-sm')}
              aria-label="Clear conversation"
              title="Clear conversation"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Clear chat</span>
            </button>
          </div>

          <div
            className="thin-scrollbar flex-1 overflow-y-auto px-4 py-5 sm:px-6"
            role="log"
            aria-live="polite"
            aria-label="Chat messages"
          >
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-4 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-gradient text-white shadow-xl shadow-brand-600/25">
                  <Sparkles className="h-8 w-8" aria-hidden="true" />
                </span>
                <h2 className="mt-5 font-display text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                  Hi, I&apos;m your SmartFAQ assistant
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  Ask me anything about our products, pricing, accounts, security, or support. Every answer comes from a
                  verified FAQ.
                </p>
                <div className="mt-6 grid w-full max-w-xl gap-2.5 sm:grid-cols-2">
                  {starterList.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void sendMessage(item.question)}
                      disabled={loading}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-left transition hover:border-brand-300 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-400/40 dark:hover:bg-white/[0.06]"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-brand-600 shadow-sm transition group-hover:bg-brand-gradient group-hover:text-white dark:bg-white/10 dark:text-brand-300">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{item.question}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">{item.category}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((message, index) => {
                  if (message.role === 'user') {
                    return (
                      <div key={message.id} className="flex animate-fade-up justify-end">
                        <div className="max-w-[88%] sm:max-w-[78%]">
                          <div className="rounded-2xl rounded-br-md bg-brand-gradient px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-line text-white shadow-md shadow-brand-600/20">
                            {message.content}
                          </div>
                        </div>
                      </div>
                    );
                  }

                  const isLatest = index === lastMessageIndex;
                  const confidence = typeof message.confidence === 'number' ? Math.round(message.confidence * 100) : null;
                  return (
                    <div key={message.id} className="flex animate-fade-up gap-2.5 sm:gap-3">
                      <span
                        className={cx(
                          'mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg',
                          message.error
                            ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                            : 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
                        )}
                      >
                        {message.error ? <AlertTriangle className="h-4 w-4" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <div className="min-w-0 max-w-[88%] sm:max-w-[82%]">
                        <div
                          className={cx(
                            'rounded-2xl rounded-tl-md border px-4 py-3 text-sm leading-relaxed break-words whitespace-pre-line shadow-sm',
                            message.error
                              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
                              : 'border-slate-200/80 bg-white text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200',
                          )}
                        >
                          {message.content}

                          {!message.error && message.answered && message.matchedFaq && (
                            <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <SourcePill source={message.source} answered={message.answered} />
                                {confidence !== null && (
                                  <span className="text-[11px] font-medium text-slate-400">{confidence}% match</span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void copyAnswer(message)}
                                className={cx(iconButton, 'h-8 w-8 self-end sm:self-auto')}
                                aria-label="Copy answer"
                                title="Copy answer"
                              >
                                {copiedId === message.id ? (
                                  <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          )}
                          {!message.error && message.answered && message.matchedFaq && (
                            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
                              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="break-words">Source FAQ: {message.matchedFaq.question}</span>
                            </p>
                          )}
                          {message.error && (
                            <div className="mt-3">
                              <button type="button" onClick={retryLast} disabled={loading} className={cx(btnSecondary, 'px-3 py-1.5 text-xs')}>
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                Try again
                              </button>
                            </div>
                          )}
                        </div>

                        {isLatest && !message.error && message.followUps && message.followUps.length > 0 && (
                          <div className="mt-3">
                            <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Related questions</p>
                            <div className="flex flex-wrap gap-2">
                              {message.followUps.map((question) => (
                                <button
                                  key={question}
                                  type="button"
                                  onClick={() => void sendMessage(question)}
                                  disabled={loading}
                                  className="rounded-full border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-left text-xs font-medium text-brand-700 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-brand-400/25 dark:bg-brand-500/10 dark:text-brand-200 dark:hover:bg-brand-500/20"
                                >
                                  {question}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div className="flex animate-fade-in gap-2.5 sm:gap-3" role="status" aria-label="Assistant is typing">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="flex items-center gap-3 rounded-2xl rounded-tl-md border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
                      <span className="flex items-center gap-1" aria-hidden="true">
                        <span className="h-2 w-2 animate-bounce-dot rounded-full bg-brand-500" />
                        <span className="h-2 w-2 animate-bounce-dot rounded-full bg-brand-500 [animation-delay:0.15s]" />
                        <span className="h-2 w-2 animate-bounce-dot rounded-full bg-brand-500 [animation-delay:0.3s]" />
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Finding the best verified answer...</span>
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 bg-white px-3 py-3 sm:px-5 sm:py-4 dark:border-white/10 dark:bg-navy-900">
            <form onSubmit={handleSubmit} className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/10 dark:border-white/10 dark:bg-white/5">
              <textarea
                ref={inputRef}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                rows={1}
                maxLength={MAX_MESSAGE_LENGTH}
                disabled={loading}
                placeholder={listening ? 'Listening... speak your question' : 'Ask about pricing, accounts, security, or support...'}
                aria-label="Type your question"
                className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:text-white dark:placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={toggleVoice}
                disabled={loading}
                aria-label={listening ? 'Stop voice input' : 'Ask with your voice'}
                aria-pressed={listening}
                title={listening ? 'Stop voice input' : 'Ask with your voice'}
                className={cx(
                  iconButton,
                  'h-10 w-10 shrink-0',
                  listening && 'animate-pulse bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
                )}
              >
                {listening ? <MicOff className="h-[18px] w-[18px]" aria-hidden="true" /> : <Mic className="h-[18px] w-[18px]" aria-hidden="true" />}
              </button>
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                title="Send message"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-lg shadow-brand-600/25 transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:focus-visible:ring-offset-navy-900"
              >
                {loading ? <Spinner /> : <Send className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>
            <div className="mt-2 flex items-center justify-between gap-3 px-1 text-[11px] text-slate-400 dark:text-slate-500">
              <span>Answers come only from verified FAQs. Gemini never invents an answer.</span>
              <span className="shrink-0 tabular-nums">{input.length}/{MAX_MESSAGE_LENGTH}</span>
            </div>
          </div>
        </section>

        {/* Sidebar */}
        <aside className="hidden flex-col gap-4 lg:flex" aria-label="Chat help">
          <div className={cx(cardBase, 'p-5')}>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Suggested questions</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">Tap a question to ask it now.</p>
            <ul className="mt-3.5 space-y-1.5">
              {starterList.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void sendMessage(item.question)}
                    disabled={loading}
                    className="flex w-full items-start gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] leading-snug font-medium text-slate-600 transition hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-brand-200"
                  >
                    <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
                    {item.question}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className={cx(cardBase, 'bg-white p-5 dark:bg-navy-900')}>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                <BrainCircuit className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Powered by hybrid AI</h2>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Local NLP gives instant answers for clear questions. Gemini helps with hard wording or follow-ups. Every reply
              cites a verified FAQ.
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
              <li>• Ask in full sentences or a few keywords.</li>
              <li>• Follow-ups like &quot;What about Scale?&quot; work.</li>
              <li>• Tap the mic to speak, or copy any answer.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-navy-900">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Grounded answers only</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              If no FAQ matches your question, the assistant says so and shares the support email. It does not guess.
            </p>
            <Link to="/admin/login" className={cx(btnGhost, 'mt-3 px-0 text-xs text-brand-600 dark:text-brand-300')}>
              Manage FAQs in the admin dashboard
            </Link>
          </div>
        </aside>
      </main>
    </div>
  );
}
