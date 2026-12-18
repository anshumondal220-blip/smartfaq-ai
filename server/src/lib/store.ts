import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createSeedFaqs } from '../data/faqs.seed';
import { DatabaseError, DEFAULT_CATEGORIES, type ChatLog, type DatabaseShape, type Faq, type Settings } from '../types';

export interface FaqInput {
  question: string;
  answer: string;
  category: string;
  keywords?: string[];
}

export interface FaqFilters {
  search?: string;
  category?: string;
}

export interface StoreOptions {
  confidenceThreshold?: number;
  seed?: boolean;
}

const MAX_STORED_CHATS = 5000;
const DB_VERSION = 1;

function emptyDb(confidenceThreshold: number, seed: boolean): DatabaseShape {
  const now = new Date().toISOString();
  return {
    version: DB_VERSION,
    faqs: seed ? createSeedFaqs() : [],
    chats: [],
    settings: { confidenceThreshold },
    meta: { createdAt: now, updatedAt: now },
  };
}

function isDatabaseShape(value: unknown): value is DatabaseShape {
  if (typeof value !== 'object' || value === null) return false;
  const db = value as Partial<DatabaseShape>;
  return (
    Array.isArray(db.faqs) &&
    Array.isArray(db.chats) &&
    typeof db.settings === 'object' &&
    db.settings !== null &&
    typeof db.settings.confidenceThreshold === 'number' &&
    typeof db.meta === 'object' &&
    db.meta !== null
  );
}

/**
 * Local JSON database with serialized, atomic writes.
 * Every mutation works on a draft copy and only replaces memory after the disk write succeeds.
 */
export class JsonStore {
  private db: DatabaseShape | null = null;
  private initPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly dataFile: string;
  private readonly options: StoreOptions;

  constructor(dataFile: string, options: StoreOptions = {}) {
    this.dataFile = dataFile;
    this.options = options;
  }

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.load().catch((error) => {
        this.initPromise = null;
        throw error;
      });
    }
    return this.initPromise;
  }

  private async load(): Promise<void> {
    try {
      const raw = await fs.readFile(this.dataFile, 'utf8');
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch (error) {
        throw new DatabaseError('The FAQ database file is damaged and cannot be read.', { cause: error });
      }
      if (!isDatabaseShape(parsed)) {
        throw new DatabaseError('The FAQ database file has an unexpected format.');
      }
      this.db = parsed;
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        if (error instanceof DatabaseError) throw error;
        throw new DatabaseError('The FAQ database could not be opened.', { cause: error });
      }
    }

    // New database: seed it on first run.
    const fresh = emptyDb(this.options.confidenceThreshold ?? 0.45, this.options.seed !== false);
    await this.write(fresh);
    this.db = fresh;
  }

  private async write(db: DatabaseShape): Promise<void> {
    const dir = path.dirname(this.dataFile);
    const tmpFile = `${this.dataFile}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf8');
      await fs.rename(tmpFile, this.dataFile);
    } catch (error) {
      await fs.rm(tmpFile, { force: true }).catch(() => undefined);
      throw new DatabaseError('The FAQ database could not be saved.', { cause: error });
    }
  }

  private async getDb(): Promise<DatabaseShape> {
    await this.init();
    if (!this.db) throw new DatabaseError('The FAQ database is not ready.');
    return this.db;
  }

  private mutate<T>(fn: (draft: DatabaseShape) => T | Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const current = await this.getDb();
      const draft = structuredClone(current);
      const result = await fn(draft);
      draft.meta.updatedAt = new Date().toISOString();
      await this.write(draft);
      this.db = draft;
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private nextFaqId(faqs: Faq[]): string {
    let max = 0;
    for (const faq of faqs) {
      const match = /^faq-(\d+)$/.exec(faq.id);
      if (match) max = Math.max(max, Number(match[1]));
    }
    let next = max + 1;
    let id = `faq-${String(next).padStart(3, '0')}`;
    const existing = new Set(faqs.map((faq) => faq.id));
    while (existing.has(id)) {
      next += 1;
      id = `faq-${String(next).padStart(3, '0')}`;
    }
    return id;
  }

  async listFaqs(filters: FaqFilters = {}): Promise<Faq[]> {
    const db = await this.getDb();
    const search = filters.search?.trim().toLowerCase();
    const category = filters.category?.trim().toLowerCase();
    return db.faqs
      .filter((faq) => {
        if (category && category !== 'all' && faq.category.toLowerCase() !== category) return false;
        if (!search) return true;
        return (
          faq.question.toLowerCase().includes(search) ||
          faq.answer.toLowerCase().includes(search) ||
          faq.category.toLowerCase().includes(search) ||
          faq.keywords.some((keyword) => keyword.toLowerCase().includes(search))
        );
      })
      .map((faq) => structuredClone(faq))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  }

  async countFaqs(): Promise<number> {
    const db = await this.getDb();
    return db.faqs.length;
  }

  async getFaq(id: string): Promise<Faq | null> {
    const db = await this.getDb();
    const faq = db.faqs.find((item) => item.id === id);
    return faq ? structuredClone(faq) : null;
  }

  async createFaq(input: FaqInput): Promise<Faq> {
    return this.mutate((draft) => {
      const now = new Date().toISOString();
      const faq: Faq = {
        id: this.nextFaqId(draft.faqs),
        question: input.question,
        answer: input.answer,
        category: input.category,
        keywords: input.keywords ?? [],
        createdAt: now,
        updatedAt: now,
      };
      draft.faqs.push(faq);
      return structuredClone(faq);
    });
  }

  async updateFaq(id: string, patch: Partial<FaqInput>): Promise<Faq | null> {
    return this.mutate((draft) => {
      const faq = draft.faqs.find((item) => item.id === id);
      if (!faq) return null;
      if (patch.question !== undefined) faq.question = patch.question;
      if (patch.answer !== undefined) faq.answer = patch.answer;
      if (patch.category !== undefined) faq.category = patch.category;
      if (patch.keywords !== undefined) faq.keywords = patch.keywords;
      faq.updatedAt = new Date().toISOString();
      return structuredClone(faq);
    });
  }

  async deleteFaq(id: string): Promise<boolean> {
    return this.mutate((draft) => {
      const index = draft.faqs.findIndex((item) => item.id === id);
      if (index === -1) return false;
      draft.faqs.splice(index, 1);
      return true;
    });
  }

  async importFaqs(items: FaqInput[], maxTotal = 5000): Promise<{ imported: Faq[]; skipped: number }> {
    return this.mutate((draft) => {
      const imported: Faq[] = [];
      let skipped = 0;
      for (const item of items) {
        if (draft.faqs.length + imported.length >= maxTotal) {
          skipped += 1;
          continue;
        }
        const now = new Date().toISOString();
        const faq: Faq = {
          id: this.nextFaqId([...draft.faqs, ...imported]),
          question: item.question,
          answer: item.answer,
          category: item.category,
          keywords: item.keywords ?? [],
          createdAt: now,
          updatedAt: now,
        };
        imported.push(faq);
        draft.faqs.push(faq);
      }
      return { imported: imported.map((faq) => structuredClone(faq)), skipped };
    });
  }

  async addChat(log: ChatLog): Promise<void> {
    await this.mutate((draft) => {
      draft.chats.push(structuredClone(log));
      if (draft.chats.length > MAX_STORED_CHATS) {
        draft.chats.splice(0, draft.chats.length - MAX_STORED_CHATS);
      }
    });
  }

  async getChats(): Promise<ChatLog[]> {
    const db = await this.getDb();
    return structuredClone(db.chats);
  }

  async getSettings(): Promise<Settings> {
    const db = await this.getDb();
    return structuredClone(db.settings);
  }

  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    return this.mutate((draft) => {
      if (patch.confidenceThreshold !== undefined) {
        draft.settings.confidenceThreshold = patch.confidenceThreshold;
      }
      return structuredClone(draft.settings);
    });
  }

  async getCategories(): Promise<Array<{ name: string; faqCount: number }>> {
    const db = await this.getDb();
    const counts = new Map<string, number>();
    for (const name of DEFAULT_CATEGORIES) counts.set(name, 0);
    for (const faq of db.faqs) counts.set(faq.category, (counts.get(faq.category) ?? 0) + 1);
    return [...counts.entries()].map(([name, faqCount]) => ({ name, faqCount }));
  }

  /** Starter questions for the chat welcome screen: one popular FAQ per default category. */
  async getSuggestionQuestions(limit = 6): Promise<Array<{ id: string; question: string; category: string }>> {
    const db = await this.getDb();
    const picked: Faq[] = [];
    const wanted = [
      'Pricing',
      'Accounts',
      'Password Recovery',
      'Technical Support',
      'Security',
      'Products',
      'Services',
      'Contact',
    ];
    const preferred = [
      'faq-010', // pricing overview
      'faq-017', // create account
      'faq-022', // forgot password
      'faq-027', // install widget
      'faq-032', // data protection
      'faq-001', // what is SmartFAQ AI
    ];
    for (const id of preferred) {
      const faq = db.faqs.find((item) => item.id === id);
      if (faq) picked.push(faq);
    }
    for (const category of wanted) {
      if (picked.length >= limit) break;
      const faq = db.faqs.find((item) => item.category === category && !picked.some((p) => p.id === item.id));
      if (faq) picked.push(faq);
    }
    for (const faq of db.faqs) {
      if (picked.length >= limit) break;
      if (!picked.some((p) => p.id === faq.id)) picked.push(faq);
    }
    return picked.slice(0, limit).map((faq) => ({ id: faq.id, question: faq.question, category: faq.category }));
  }
}
