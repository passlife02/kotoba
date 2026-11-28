import type {
  AiStatus,
  AppSettings,
  DashboardData,
  GradeResult,
  Meta,
  QuizGrade,
  QuizQuestion,
  StatsData,
  StudyQueue,
  Word,
  WordListResponse,
} from "./types";
import type {
  ChatMessage,
  Facets,
  GradePayload,
  KotobaApi,
  MediaStatus,
  QuizParams,
  SessionPayload,
  SettingsResponse,
  WordQuery,
} from "./api-types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!response.ok) {
    const message = (data as { error?: string })?.error || `请求失败（HTTP ${response.status}）`;
    throw new Error(message);
  }
  return data as T;
}

function quizQuery(params: QuizParams): string {
  const query = new URLSearchParams();
  if (params.levels) query.set("levels", params.levels);
  if (params.count) query.set("count", String(params.count));
  if (params.types) query.set("types", params.types);
  return query.toString();
}

export const httpApi: KotobaApi = {
  mode: "server",

  meta: () => request<Meta>("/api/meta"),
  dashboard: () => request<DashboardData>("/api/dashboard"),
  stats: () => request<StatsData>("/api/stats"),

  words: (params: WordQuery) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") query.set(key, String(value));
    }
    return request<WordListResponse>(`/api/words?${query.toString()}`);
  },

  facets: () => request<Facets>("/api/words/facets"),

  word: (id: string) =>
    request<Word & { schedule: Record<string, import("./types").IntervalPreview> | null }>(
      `/api/words/${encodeURIComponent(id)}`,
    ),

  favorite: (id: string) =>
    request<{ favorite: boolean }>(`/api/words/${encodeURIComponent(id)}/favorite`, { method: "POST" }),

  queue: (kind: "new" | "review", limit = 20) =>
    request<StudyQueue>(`/api/study/queue?kind=${kind}&limit=${limit}`),

  grade: (payload: GradePayload) =>
    request<GradeResult>("/api/study/grade", { method: "POST", body: JSON.stringify(payload) }),

  session: (payload: SessionPayload) =>
    request<{ ok: boolean }>("/api/study/session", { method: "POST", body: JSON.stringify(payload) }),

  quiz: (params: QuizParams) =>
    request<{ questions: QuizQuestion[]; meta: { levels: import("./types").Level[]; count: number } }>(
      `/api/quiz?${quizQuery(params)}`,
    ),

  quizGrade: (id: string, answer: string) =>
    request<QuizGrade>("/api/quiz/grade", { method: "POST", body: JSON.stringify({ id, answer }) }),

  settings: () =>
    request<SettingsResponse>("/api/settings"),

  saveSettings: (patch: Partial<AppSettings>) =>
    request<{ ok: boolean; settings: AppSettings }>("/api/settings", {
      method: "PUT",
      body: JSON.stringify({ settings: patch }),
    }),

  testAi: () => request<{ ok: boolean; content: string; model: string }>("/api/settings/test-ai", { method: "POST" }),

  aiStatus: () => request<AiStatus>("/api/ai/status"),

  aiChat: (messages: ChatMessage[]) =>
    request<{ content: string; model: string }>("/api/ai/chat", {
      method: "POST",
      body: JSON.stringify({ messages }),
    }),

  aiHistory: () =>
    request<{ items: { id: number; role: "user" | "assistant"; content: string; created_at: number }[] }>(
      "/api/ai/history",
    ),

  aiClear: () => request<{ ok: boolean }>("/api/ai/history", { method: "DELETE" }),

  explain: (wordId: string) =>
    request<{ text: string; word: Word }>(`/api/ai/explain/${encodeURIComponent(wordId)}`),

  mediaStatus: () => request<MediaStatus>("/api/media/status"),

  reset: (scope: "progress" | "all") =>
    request<{ ok: boolean }>("/api/reset", { method: "POST", body: JSON.stringify({ scope }) }),

  exportBackup: async () => {
    const response = await fetch("/api/export");
    if (!response.ok) throw new Error(`导出失败（HTTP ${response.status}）`);
    return response.blob();
  },
};
