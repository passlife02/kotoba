import type {
  AiStatus,
  AppSettings,
  DashboardData,
  GradeResult,
  IntervalPreview,
  Level,
  Meta,
  QuizGrade,
  QuizQuestion,
  StatsData,
  StudyQueue,
  Word,
  WordListResponse,
} from "./types";

export interface WordQuery {
  q?: string;
  level?: string;
  freq?: string;
  pos?: string;
  tag?: string;
  status?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export interface Facets {
  levels: { level: Level; n: number }[];
  freqs: { freq: string; n: number }[];
  pos: { pos: string; n: number }[];
}

export interface GradePayload {
  wordId: string;
  rating: number;
  mode?: string;
  durationMs?: number;
}

export interface SessionPayload {
  kind: string;
  startedAt: number;
  endedAt: number;
  total: number;
  correct: number;
  newCount: number;
  reviewCount: number;
  durationMs: number;
}

export interface QuizParams {
  levels?: string;
  count?: number;
  types?: string;
}

export interface SettingsResponse {
  settings: AppSettings;
  hasApiKey: boolean;
  media: { root: string; defaultRoot: string };
}

export interface MediaStatus {
  root: string;
  configured: boolean;
  defaultRoot: string;
  files: number;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AiHistoryResponse {
  items: { id: number; role: "user" | "assistant"; content: string; created_at: number }[];
}

export interface KotobaApi {
  readonly mode: "server" | "local";
  meta(): Promise<Meta>;
  dashboard(): Promise<DashboardData>;
  stats(): Promise<StatsData>;
  words(params: WordQuery): Promise<WordListResponse>;
  facets(): Promise<Facets>;
  word(id: string): Promise<Word & { schedule: Record<string, IntervalPreview> | null }>;
  favorite(id: string): Promise<{ favorite: boolean }>;
  queue(kind: "new" | "review", limit?: number): Promise<StudyQueue>;
  grade(payload: GradePayload): Promise<GradeResult>;
  session(payload: SessionPayload): Promise<{ ok: boolean }>;
  quiz(params: QuizParams): Promise<{ questions: QuizQuestion[]; meta: { levels: Level[]; count: number } }>;
  quizGrade(id: string, answer: string): Promise<QuizGrade>;
  settings(): Promise<SettingsResponse>;
  saveSettings(patch: Partial<AppSettings>): Promise<{ ok: boolean; settings: AppSettings }>;
  testAi(): Promise<{ ok: boolean; content: string; model: string }>;
  aiStatus(): Promise<AiStatus>;
  aiChat(messages: ChatMessage[]): Promise<{ content: string; model: string }>;
  aiHistory(): Promise<AiHistoryResponse>;
  aiClear(): Promise<{ ok: boolean }>;
  explain(wordId: string): Promise<{ text: string; word: Word }>;
  mediaStatus(): Promise<MediaStatus>;
  reset(scope: "progress" | "all"): Promise<{ ok: boolean }>;
  exportBackup(): Promise<Blob>;
}
