/**
 * Local NLP toolkit: cleaning, tokenization, stop words, stemming, keyword
 * extraction, TF-IDF vectors, cosine similarity, Jaro-Winkler fuzzy matching,
 * and a small synonym/concept layer for semantic matching.
 * No external services are used here.
 */

export const STOP_WORDS = new Set(
  (
    'a an the is are was were be been being am do does did done doing have has had having ' +
    'i me my mine myself you your yours yourself we us our ours ourselves they them their theirs ' +
    'he him his she her hers it its itself this that these those and or but if then so than too very ' +
    'can could should would will shall may might must ought to of in on at for with about from by as ' +
    'into onto over under after before between through during out up down off again further once ' +
    'here there when where why how what which who whom whose all any both each few more most other ' +
    'some such nor only own same just also get got im ive id ill dont doesnt didnt cant cannot isnt ' +
    'arent wasnt werent wont wouldnt shouldnt couldnt let lets please hi hello hey thanks thank ok ' +
    'okay really actually tell know want need like s t re ve ll d m'
  ).split(/\s+/),
);

/** Lowercase, remove accents and punctuation, and collapse whitespace. */
export function cleanText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Light, deterministic stemmer. Applied to both documents and queries. */
export function stem(word: string): string {
  let w = word;
  if (w.length <= 3) return w;
  if (/ies$/.test(w) && w.length > 4) {
    w = `${w.slice(0, -3)}y`;
  } else if (/sses$/.test(w)) {
    w = w.slice(0, -2);
  } else if (/ing$/.test(w) && w.length > 5) {
    w = w.slice(0, -3);
    if (/(.)\1$/.test(w) && !/(ll|ss|zz)$/.test(w)) w = w.slice(0, -1);
  } else if (/ed$/.test(w) && w.length > 4) {
    w = w.slice(0, -2);
    if (/(.)\1$/.test(w) && !/(ll|ss|zz)$/.test(w)) w = w.slice(0, -1);
  } else if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) {
    w = w.slice(0, -1);
  }
  if (w.length > 3 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

/** Clean, split, remove stop words, and stem. */
export function tokenize(text: string): string[] {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  const tokens: string[] = [];
  for (const word of cleaned.split(' ')) {
    if (word.length < 2 || STOP_WORDS.has(word)) continue;
    tokens.push(stem(word));
  }
  return tokens;
}

/** Keyword extraction: frequent, meaningful terms in a piece of text. */
export function extractKeywords(text: string, limit = 8): string[] {
  const words = cleanText(text)
    .split(' ')
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
  const counts = new Map<string, number>();
  const original = new Map<string, string>();
  for (const word of words) {
    const key = stem(word);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!original.has(key)) original.set(key, word);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([key]) => original.get(key) ?? key);
}

// ------------------------------------------------------------------ TF-IDF

export interface TfIdfModel {
  idf: Map<string, number>;
  defaultIdf: number;
  documentCount: number;
}

/** Build an IDF model from tokenized documents (one token list per FAQ). */
export function buildTfIdf(documents: string[][]): TfIdfModel {
  const documentCount = documents.length;
  const df = new Map<string, number>();
  for (const doc of documents) {
    for (const token of new Set(doc)) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }
  const idf = new Map<string, number>();
  for (const [token, count] of df) {
    idf.set(token, Math.log((documentCount + 1) / (count + 1)) + 1);
  }
  const defaultIdf = Math.log(documentCount + 1) + 1;
  return { idf, defaultIdf, documentCount };
}

export function idfOf(token: string, model: TfIdfModel): number {
  return model.idf.get(token) ?? model.defaultIdf;
}

/** Convert weighted term frequencies into an L2-normalized TF-IDF vector. */
export function buildTfIdfVector(termWeights: Map<string, number>, model: TfIdfModel): Map<string, number> {
  const vector = new Map<string, number>();
  let norm = 0;
  for (const [token, weight] of termWeights) {
    if (weight <= 0) continue;
    const value = (1 + Math.log(weight)) * idfOf(token, model);
    vector.set(token, value);
    norm += value * value;
  }
  if (norm > 0) {
    const length = Math.sqrt(norm);
    for (const [token, value] of vector) vector.set(token, value / length);
  }
  return vector;
}

export function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const [token, value] of small) {
    const other = large.get(token);
    if (other !== undefined) dot += value * other;
  }
  return Math.max(0, Math.min(1, dot));
}

// ------------------------------------------------------------ Jaro-Winkler

/** Jaro-Winkler similarity between two strings, in the range 0..1. */
export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;

  const matchDistance = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatches = new Array<boolean>(a.length).fill(false);
  const bMatches = new Array<boolean>(b.length).fill(false);
  let matches = 0;

  for (let i = 0; i < a.length; i += 1) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, b.length);
    for (let j = start; j < end; j += 1) {
      if (bMatches[j] || a[i] !== b[j]) continue;
      aMatches[i] = true;
      bMatches[j] = true;
      matches += 1;
      break;
    }
  }
  if (matches === 0) return 0;

  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (!aMatches[i]) continue;
    while (!bMatches[k]) k += 1;
    if (a[i] !== b[k]) transpositions += 1;
    k += 1;
  }
  const t = transpositions / 2;
  const jaro = (matches / a.length + matches / b.length + (matches - t) / matches) / 3;

  let prefix = 0;
  const maxPrefix = Math.min(4, a.length, b.length);
  while (prefix < maxPrefix && a[prefix] === b[prefix]) prefix += 1;
  return jaro > 0.7 ? jaro + prefix * 0.1 * (1 - jaro) : jaro;
}

// -------------------------------------------------------------- Semantics

/**
 * Synonym / concept groups. Two texts are semantically close when they use
 * different words from the same group (for example "cost", "price", "fee").
 */
export const CONCEPT_TERMS: Record<string, string[]> = {
  price: ['price', 'pricing', 'cost', 'costs', 'charge', 'charges', 'charged', 'fee', 'fees', 'pay', 'payment', 'payments', 'billing', 'bill', 'subscription', 'plan', 'plans', 'tier', 'tiers', 'rate', 'rates', 'expensive', 'cheap', 'affordable', 'budget', 'dollar', 'dollars', 'usd', 'quote', 'invoice', 'money', 'how much'],
  plans: ['starter', 'growth', 'scale', 'enterprise', 'basic', 'premium', 'business', 'company', 'organization'],
  trial: ['trial', 'free', 'try', 'demo', 'walkthrough', 'pilot', 'test', 'before i buy', 'before buying'],
  cancel: ['cancel', 'cancellation', 'canceling', 'cancelling', 'downgrade', 'unsubscribe', 'terminate', 'quit', 'end subscription', 'overage', 'billing cycle'],
  refund: ['refund', 'refunds', 'reimbursement', 'money back', 'guarantee', 'reimbursed'],
  annual: ['annual', 'annually', 'yearly', 'per year', 'discount', 'discounts', 'nonprofit', 'nonprofits', 'education', 'educational', 'school', 'schools', 'student', 'students', 'save', 'saving', 'savings', 'percent'],
  account: ['account', 'accounts', 'signup', 'sign up', 'register', 'registration', 'join', 'workspace', 'profile', 'member', 'membership', 'user', 'users', 'invite', 'team', 'teammate', 'role', 'roles', 'seat', 'seats', 'permission', 'permissions', 'ownership', 'owner', 'transfer', 'handover', 'email', 'address', 'change', 'update', 'edit', 'profile'],
  deletion: ['delete', 'remove', 'erase', 'deactivate', 'close account', 'danger zone', 'permanently', 'recover', 'recovery'],
  password: ['password', 'passwords', 'passcode', 'forgot', 'reset', 'recover', 'recovery', 'locked', 'lockout', 'unlock', 'signin', 'sign in', 'login', 'log in', 'credential', 'credentials', 'access', 'cant login'],
  support: ['support', 'help', 'contact', 'reach', 'assistance', 'human', 'agent', 'representative', 'person', 'someone', 'talk', 'speak', 'ticket', 'response', 'reply', 'helpdesk', 'hours', 'emergency', '24/7', 'customer service'],
  technical: ['widget', 'install', 'installation', 'embed', 'snippet', 'script', 'code', 'tag', 'website', 'site', 'domain', 'browser', 'browsers', 'chrome', 'safari', 'firefox', 'edge', 'compatible', 'compatibility', 'internet explorer', 'error', 'bug', 'broken', 'issue', 'problem', 'showing', 'visible', 'displaying', 'appear', 'missing', 'loading', 'load', 'slow', 'troubleshoot', 'troubleshooting', 'publish', 'cache', 'adblocker'],
  integration: ['integration', 'integrations', 'api', 'rest', 'key', 'keys', 'slack', 'zendesk', 'intercom', 'hubspot', 'rate limit', 'request', 'requests', 'endpoint', 'endpoints', 'webhook', 'webhooks', 'native', 'connect', 'tools'],
  data: ['csv', 'import', 'export', 'upload', 'download', 'file', 'files', 'spreadsheet', 'excel', 'bulk', 'rows', 'columns', 'backup', 'migrate', 'migration', 'move data'],
  mobile: ['mobile', 'app', 'apps', 'ios', 'android', 'phone', 'smartphone', 'tablet', 'native app', 'device', 'devices', 'home screen'],
  language: ['language', 'languages', 'multilingual', 'translate', 'translation', 'spanish', 'french', 'german', 'hindi', 'english', 'locale'],
  customize: ['customize', 'custom', 'customization', 'brand', 'branding', 'branded', 'logo', 'color', 'colors', 'accent', 'theme', 'white label', 'badge', 'welcome message'],
  analytics: ['analytics', 'report', 'reports', 'dashboard', 'stats', 'statistics', 'metrics', 'insights', 'chart', 'charts', 'tracking'],
  ai: ['gemini', 'ai', 'nlp', 'matching', 'engine', 'model', 'models', 'train', 'training', 'intelligent', 'smart', 'tfidf', 'cosine', 'semantic', 'fuzzy', 'artificial intelligence'],
  security: ['security', 'secure', 'secured', 'protection', 'protect', 'protected', 'encryption', 'encrypted', 'encrypt', 'tls', 'aes', 'soc', 'compliance', 'compliant', 'gdpr', 'ccpa', 'privacy', 'private', 'safe', 'safety', 'dpa', 'breach', 'leak', 'leaked', 'hacked', 'incident', 'compromised', 'vulnerability', 'monitoring'],
  uptime: ['uptime', 'sla', 'downtime', 'down', 'outage', 'availability', 'status', 'reliable', 'reliability', 'maintenance'],
  onboarding: ['onboarding', 'onboard', 'setup', 'configure', 'configuration', 'session', 'guided', 'checklist', 'consulting', 'consultant', 'development', 'developer', 'build', 'custom software'],
  vulnerability: ['vulnerability', 'vulnerabilities', 'breach', 'hack', 'hacked', 'disclosure', 'security issue', 'report security'],
};

const tokenConcepts = new Map<string, Set<string>>();

function initTokenConcepts(): void {
  if (tokenConcepts.size > 0) return;
  for (const [concept, terms] of Object.entries(CONCEPT_TERMS)) {
    for (const term of terms) {
      for (const token of tokenize(term)) {
        let set = tokenConcepts.get(token);
        if (!set) {
          set = new Set<string>();
          tokenConcepts.set(token, set);
        }
        set.add(concept);
      }
    }
  }
}

/** Map content tokens (already stemmed) to the synonym concepts they belong to. */
export function extractConcepts(tokens: string[]): Set<string> {
  initTokenConcepts();
  const concepts = new Set<string>();
  for (const token of tokens) {
    const found = tokenConcepts.get(token);
    if (found) for (const concept of found) concepts.add(concept);
  }
  return concepts;
}

/** Semantic similarity between two concept sets (Dice / F1 coefficient). */
export function conceptSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const concept of small) if (large.has(concept)) shared += 1;
  return (2 * shared) / (a.size + b.size);
}
