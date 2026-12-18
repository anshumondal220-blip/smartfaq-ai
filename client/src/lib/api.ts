import type {
  ActivityLog,
  ActivityResult,
  AdminSettings,
  AnalyticsData,
  AnalyticsRange,
  CategoryInfo,
  ChatApiResponse,
  ChatRole,
  Faq,
  FaqPayload,
  HealthInfo,
  ImportResult,
  Suggestion,
} from '../types';

const TOKEN_KEY = 'smartfaq_admin_token';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status = 0, code = 'REQUEST_FAILED', details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage can be blocked by the browser. The app still works for this page view.
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  if (options.body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
  if (options.auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0, 'NETWORK_ERROR');
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const errorBody = (payload as { error?: { message?: string; code?: string; details?: unknown } } | null)?.error;
    if (response.status === 401 && options.auth) {
      window.dispatchEvent(new Event('smartfaq:unauthorized'));
    }
    throw new ApiError(
      errorBody?.message ?? `Request failed (${response.status}). Please try again.`,
      response.status,
      errorBody?.code ?? 'REQUEST_FAILED',
      errorBody?.details,
    );
  }

  return payload as T;
}

function toQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const api = {
  health: () => request<HealthInfo>('/health'),

  categories: async (): Promise<CategoryInfo[]> => {
    const result = await request<{ categories: CategoryInfo[] }>('/categories');
    return result.categories;
  },

  suggestions: async (): Promise<Suggestion[]> => {
    const result = await request<{ suggestions: Suggestion[] }>('/suggestions');
    return result.suggestions;
  },

  chat: (payload: { message: string; sessionId?: string; history?: Array<{ role: ChatRole; content: string }> }) =>
    request<ChatApiResponse>('/chat', { method: 'POST', body: payload }),

  faqs: async (filters: { search?: string; category?: string } = {}): Promise<Faq[]> => {
    const result = await request<{ faqs: Faq[]; total: number }>(`/faqs${toQuery(filters)}`);
    return result.faqs;
  },

  createFaq: async (payload: FaqPayload): Promise<Faq> => {
    const result = await request<{ faq: Faq }>('/faqs', { method: 'POST', body: payload, auth: true });
    return result.faq;
  },

  updateFaq: async (id: string, payload: Partial<FaqPayload>): Promise<Faq> => {
    const result = await request<{ faq: Faq }>(`/faqs/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      auth: true,
    });
    return result.faq;
  },

  deleteFaq: (id: string) => request<{ success: boolean; id: string }>(`/faqs/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),

  importFaqs: (file: File): Promise<ImportResult> => {
    const form = new FormData();
    form.append('file', file);
    return request<ImportResult>('/faqs/import', { method: 'POST', body: form, auth: true });
  },

  login: (password: string) => request<{ token: string; expiresIn: string }>('/admin/login', { method: 'POST', body: { password } }),

  me: () => request<{ role: string }>('/admin/me', { auth: true }),

  settings: () => request<AdminSettings>('/admin/settings', { auth: true }),

  updateSettings: (confidenceThreshold: number) =>
    request<AdminSettings>('/admin/settings', { method: 'PUT', body: { confidenceThreshold }, auth: true }),

  analytics: (range: AnalyticsRange) => request<AnalyticsData>(`/analytics${toQuery({ range })}`, { auth: true }),

  activity: (params: { limit?: number; status?: 'all' | 'answered' | 'unanswered'; search?: string } = {}) =>
    request<ActivityResult>(`/analytics/activity${toQuery(params)}`, { auth: true }),
};

export type { ActivityLog };
