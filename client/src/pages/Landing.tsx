import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Database,
  Mic,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { SiteFooter } from '../components/SiteFooter';
import { ThemeToggle } from '../components/ThemeToggle';
import { btnPrimary, btnSecondary, cardBase } from '../components/ui';
import { api } from '../lib/api';
import { cx } from '../lib/format';
import type { CategoryInfo, Suggestion } from '../types';

const FALLBACK_CATEGORIES = [
  'Products',
  'Services',
  'Pricing',
  'Accounts',
  'Password Recovery',
  'Technical Support',
  'Security',
  'Contact',
];

const FALLBACK_QUESTIONS: Suggestion[] = [
  { id: 'q1', question: 'How much does SmartFAQ AI cost?', category: 'Pricing' },
  { id: 'q2', question: 'How do I create a SmartFAQ AI account?', category: 'Accounts' },
  { id: 'q3', question: 'I forgot my password. How do I reset it?', category: 'Password Recovery' },
  { id: 'q4', question: 'How do I install the chat widget on my website?', category: 'Technical Support' },
  { id: 'q5', question: 'How is my data protected?', category: 'Security' },
];

const FEATURES: Array<{ icon: LucideIcon; title: string; text: string }> = [
  {
    icon: BrainCircuit,
    title: 'Hybrid NLP matching',
    text: 'Text cleaning, tokenization, stop-word removal, TF-IDF, cosine similarity, fuzzy matching, and semantic synonyms score every FAQ in milliseconds.',
  },
  {
    icon: Sparkles,
    title: 'Gemini when it helps',
    text: 'Weak, complex, or differently worded questions go to Google Gemini. It picks from the top FAQ candidates and never answers without a source.',
  },
  {
    icon: Database,
    title: 'Your FAQ knowledge base',
    text: 'Start with 40 verified FAQs across 8 categories. Add, edit, delete, search, filter, and move content with CSV import and export.',
  },
  {
    icon: BarChart3,
    title: 'Analytics that teach',
    text: 'See popular questions, unanswered gaps, success rate, answer sources, and category trends. Improve your FAQs with real visitor questions.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure by design',
    text: 'Admin routes use signed tokens and rate limits. Inputs are validated, and your Gemini API key stays on the server, never in the browser.',
  },
  {
    icon: Bot,
    title: 'A chat people enjoy',
    text: 'Voice input, copy answer, saved history, suggested questions, follow-up chips, and a clean layout on phones, tablets, and desktops.',
  },
];

const STEPS: Array<{ icon: LucideIcon; title: string; text: string }> = [
  {
    icon: Bot,
    title: 'Ask in plain language',
    text: 'A visitor types or speaks a question. Short follow-ups like "What about Scale?" use the earlier question for context.',
  },
  {
    icon: BrainCircuit,
    title: 'Local NLP scores every FAQ',
    text: 'TF-IDF, cosine similarity, fuzzy word matching, and synonym concepts produce a ranked list. This step needs no API key.',
  },
  {
    icon: Sparkles,
    title: 'Gemini helps when needed',
    text: 'If the best local score is weak or the wording is hard, Gemini picks one of the top FAQ candidates. If it cannot cite one, it does not answer.',
  },
  {
    icon: ShieldCheck,
    title: 'Get a verified answer',
    text: 'Each reply shows its source FAQ and related questions. Every chat is logged so admins can see what people ask and what is missing.',
  },
];

export default function Landing() {
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api.categories(), api.suggestions()]).then(([categoryResult, suggestionResult]) => {
      if (cancelled) return;
      if (categoryResult.status === 'fulfilled') setCategories(categoryResult.value);
      if (suggestionResult.status === 'fulfilled') setSuggestions(suggestionResult.value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryCards = categories.length > 0 ? categories : FALLBACK_CATEGORIES.map((name) => ({ name, faqCount: 0 }));
  const popular = suggestions.length > 0 ? suggestions.slice(0, 5) : FALLBACK_QUESTIONS;

  return (
    <div className="min-h-dvh overflow-x-hidden bg-slate-50 dark:bg-navy-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-navy-950/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex dark:text-slate-300" aria-label="Main navigation">
            <a className="transition hover:text-brand-600 dark:hover:text-brand-300" href="#features">
              Features
            </a>
            <a className="transition hover:text-brand-600 dark:hover:text-brand-300" href="#how-it-works">
              How it works
            </a>
            <a className="transition hover:text-brand-600 dark:hover:text-brand-300" href="#categories">
              Categories
            </a>
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link to="/admin/login" className={cx(btnSecondary, 'hidden px-3.5 py-2 sm:inline-flex')}>
              Admin
            </Link>
            <Link to="/chat" className={cx(btnPrimary, 'px-3.5 py-2 sm:px-4 sm:py-2.5')}>
              Get Started
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative isolate overflow-hidden">
          <div className="bg-hero-grid pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />
          <div className="pointer-events-none absolute -top-32 -left-24 -z-10 h-96 w-96 animate-pulse-slow rounded-full bg-brand-300/40 blur-3xl dark:bg-brand-700/25" aria-hidden="true" />
          <div className="pointer-events-none absolute top-10 -right-24 -z-10 h-96 w-96 animate-pulse-slow rounded-full bg-blue-300/40 blur-3xl [animation-delay:1.5s] dark:bg-blue-700/20" aria-hidden="true" />

          <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8 lg:pt-20 lg:pb-24">
            <div className="animate-fade-up text-center lg:text-left">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-200/70 bg-white/70 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur dark:border-brand-400/20 dark:bg-white/5 dark:text-brand-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Local NLP + Google Gemini · grounded in your FAQs
              </span>
              <h1 className="mt-6 font-display text-4xl leading-[1.06] font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
                Verified answers,
                <br />
                <span className="text-gradient">instantly.</span>
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg lg:mx-0 dark:text-slate-300">
                SmartFAQ AI turns your FAQ knowledge base into a fast, friendly chatbot. Clear questions get instant local
                matches. Hard or follow-up questions get help from Gemini — always with a verified source.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                <Link to="/chat" className={cx(btnPrimary, 'px-6 py-3.5 text-base')}>
                  Get Started
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <a href="#how-it-works" className={cx(btnSecondary, 'px-6 py-3.5 text-base')}>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  See how it works
                </a>
              </div>
              <ul className="mt-9 grid gap-3 text-sm text-slate-600 sm:grid-cols-3 dark:text-slate-300">
                <li className="flex items-center justify-center gap-2 lg:justify-start">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    <Zap className="h-4 w-4" aria-hidden="true" />
                  </span>
                  Instant local matches
                </li>
                <li className="flex items-center justify-center gap-2 lg:justify-start">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  Verified FAQ sources
                </li>
                <li className="flex items-center justify-center gap-2 lg:justify-start">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  Gemini when needed
                </li>
              </ul>
            </div>

            {/* Chat preview */}
            <div className="relative mx-auto w-full max-w-md animate-fade-up [animation-delay:120ms] lg:max-w-none">
              <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-tr from-brand-500/25 via-blue-500/15 to-transparent blur-2xl" aria-hidden="true" />
              <div className="relative rounded-3xl border border-slate-200/80 bg-white/90 p-4 shadow-2xl shadow-navy-950/10 backdrop-blur sm:p-5 dark:border-white/10 dark:bg-navy-900/90">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-brand-gradient text-white shadow-lg shadow-brand-600/30">
                      <Bot className="h-5 w-5" aria-hidden="true" />
                      <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-navy-900" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">SmartFAQ Assistant</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Online · replies in seconds</p>
                    </div>
                  </div>
                  <span className="hidden rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-500 sm:inline-flex dark:border-white/10 dark:text-slate-400">
                    Example chat
                  </span>
                </div>

                <div className="space-y-4 py-5">
                  <div className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-gradient px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-brand-600/20">
                      How much does the Growth plan cost?
                    </p>
                  </div>
                  <div className="flex gap-2.5">
                    <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="max-w-[88%]">
                      <div className="rounded-2xl rounded-tl-md border border-slate-200/70 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700 dark:border-white/5 dark:bg-white/5 dark:text-slate-200">
                        Growth is <strong className="font-semibold text-slate-900 dark:text-white">$49 per month</strong> or $470
                        per year. It includes 1,000 FAQs, 5,000 chats per month, Gemini assistance, and 3 seats.
                      </div>
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Verified FAQ · Pricing
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-gradient px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-brand-600/20">
                      What about Scale?
                    </p>
                  </div>
                  <div className="flex gap-2.5">
                    <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="max-w-[88%]">
                      <div className="rounded-2xl rounded-tl-md border border-slate-200/70 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-700 dark:border-white/5 dark:bg-white/5 dark:text-slate-200">
                        Scale is <strong className="font-semibold text-slate-900 dark:text-white">$199 per month</strong> or
                        $1,990 per year. It adds unlimited FAQs, 25,000 chats, the REST API, SSO, and 10 seats.
                      </div>
                      <div className="mt-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Follow-up understood · Verified FAQ
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/5">
                  <p className="flex-1 truncate text-sm text-slate-400">Ask about pricing, accounts, security...</p>
                  <Mic className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-gradient text-white shadow-md shadow-brand-600/25">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <div className="absolute -top-5 -right-2 hidden animate-float items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-xl shadow-navy-950/10 sm:flex lg:-right-5 dark:border-white/10 dark:bg-navy-850">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Source verified</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Every answer cites an FAQ</p>
                </div>
              </div>
              <div className="absolute -bottom-5 -left-2 hidden animate-float items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-xl shadow-navy-950/10 [animation-delay:2s] sm:flex lg:-left-5 dark:border-white/10 dark:bg-navy-850">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-100 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <BrainCircuit className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">Hybrid matching</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">NLP first, then Gemini</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Stats */}
        <section className="border-y border-slate-200/80 bg-white/70 dark:border-white/10 dark:bg-white/[0.02]">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-8">
            {[
              { value: '40', label: 'verified starter FAQs' },
              { value: '8', label: 'ready-made FAQ categories' },
              { value: '2', label: 'matching engines working together' },
              { value: '24/7', label: 'chat availability for visitors' },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-gradient font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{stat.value}</p>
                <p className="mx-auto mt-1 max-w-[11rem] text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-slate-400">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase dark:text-brand-300">Features</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                Everything you need for trustworthy self-serve support
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
                No answer is invented. Local matching gives speed. Gemini adds understanding. Your FAQs stay the single
                source of truth.
              </p>
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article
                  key={feature.title}
                  className={cx(cardBase, 'group p-6 transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-600/10 dark:hover:border-brand-400/30')}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 transition duration-300 group-hover:bg-brand-gradient group-hover:text-white dark:bg-brand-500/15 dark:text-brand-300">
                    <feature.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-display text-base font-bold text-slate-900 dark:text-white">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-20 border-y border-slate-200/80 bg-white py-20 sm:py-24 dark:border-white/10 dark:bg-navy-900/40">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase dark:text-brand-300">How it works</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                From question to verified answer in four steps
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
                The engine answers right away when it is sure. When it is not sure, it asks Gemini for help and checks the
                source before replying.
              </p>
            </div>
            <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className={cx(cardBase, 'relative overflow-hidden p-6')}>
                  <span className="pointer-events-none absolute -top-2 right-3 font-display text-6xl font-extrabold text-slate-100 select-none dark:text-white/[0.05]" aria-hidden="true">
                    0{index + 1}
                  </span>
                  <span className="relative grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                    <step.icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="relative mt-5 font-display text-base font-bold text-slate-900 dark:text-white">{step.title}</h3>
                  <p className="relative mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Categories + popular questions */}
        <section id="categories" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14 lg:px-8">
            <div>
              <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase dark:text-brand-300">Knowledge base</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                Answers ready for the questions people actually ask
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
                Every category below is live in the chat right now. Admins can edit any FAQ, add new ones, or import a CSV
                file in seconds.
              </p>
              <div className="mt-8 grid grid-cols-2 gap-3">
                {categoryCards.map((category) => (
                  <div
                    key={category.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-sm transition hover:border-brand-200 dark:border-white/10 dark:bg-navy-900 dark:hover:border-brand-400/30"
                  >
                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{category.name}</span>
                    {category.faqCount > 0 && (
                      <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                        {category.faqCount}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className={cx(cardBase, 'p-5 sm:p-7')}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">Try a popular question</h3>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                  Opens in chat
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">Pick one and see the answer with its source.</p>
              <ul className="mt-5 space-y-3">
                {popular.map((item) => (
                  <li key={item.id}>
                    <Link
                      to={`/chat?q=${encodeURIComponent(item.question)}`}
                      className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 px-4 py-3.5 transition hover:border-brand-300 hover:bg-white hover:shadow-md dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-400/40 dark:hover:bg-white/[0.06]"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-800 group-hover:text-brand-700 dark:text-slate-100 dark:group-hover:text-brand-200">
                          {item.question}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{item.category}</span>
                      </span>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-slate-400 shadow-sm transition group-hover:bg-brand-gradient group-hover:text-white dark:bg-white/10 dark:text-slate-300">
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="px-4 pb-20 sm:px-6 sm:pb-24 lg:px-8">
          <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-3xl bg-navy-900 px-6 py-12 text-center shadow-2xl shadow-navy-950/25 sm:px-12 sm:py-16">
            <div className="pointer-events-none absolute -top-24 -left-16 -z-10 h-72 w-72 rounded-full bg-brand-500/40 blur-3xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -right-16 -bottom-24 -z-10 h-72 w-72 rounded-full bg-blue-500/30 blur-3xl" aria-hidden="true" />
            <h2 className="mx-auto max-w-2xl font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Ready to give instant, verified answers?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-brand-100/90">
              Open the chat and ask anything. Or sign in to the admin dashboard to manage FAQs, view analytics, and tune
              matching.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/chat" className={cx(btnPrimary, 'px-6 py-3.5 text-base')}>
                Open the chat
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <Link
                to="/admin/login"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-base font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                Admin dashboard
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
