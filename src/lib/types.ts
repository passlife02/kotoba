export type Level = "N5" | "N4" | "N3" | "N2" | "N1";

export interface Segment {
  t: string;
  r?: string;
  hi?: boolean;
  blank?: boolean;
}

export interface Sentence {
  id: number;
  seq: number;
  type: string;
  kanji: string;
  segments: Segment[];
  defSC: string;
  defTC: string;
  audio: string | null;
}

export interface Pretest {
  options: { key: string; label: string; wordId: string }[];
  answerKey: string;
}

export interface IntervalPreview {
  due: string;
  dueAt: number;
  scheduledDays: number;
  state: number;
  label: string;
}

export interface Word {
  id: string;
  headword: string;
  kana: string;
  romaji: string;
  pitch: string;
  pos: string;
  posLabels: string[];
  defSC: string;
  defTC: string;
  plus: string;
  segments: Segment[];
  plusSegments: Segment[];
  audio: string | null;
  level: Level;
  freqClass: string | null;
  tags: string[];
  state: number;
  dueAt: number | null;
  reps: number;
  lapses: number;
  stability: number;
  difficulty: number;
  learningSteps: number;
  scheduledDays: number;
  lastReviewAt: number | null;
  favorite: boolean;
  introducedAt: number | null;
  sentences?: Sentence[];
  promptSentence?: Sentence | null;
  pretest?: Pretest;
  preview?: Record<string, IntervalPreview>;
  schedule?: Record<string, IntervalPreview> | null;
}

export interface AppSettings {
  "profile.name": string;
  "study.targetLevels": Level[];
  "study.dailyNew": number;
  "study.dailyReview": number;
  "study.autoAudio": boolean;
  "display.theme": "light" | "dark" | "system";
  "display.ruby": boolean;
  "display.pitch": boolean;
  "display.reduceMotion": boolean;
  "display.wordSize": "sm" | "md" | "lg";
  "audio.ttsVoice": string;
  "audio.ttsRate": number;
  "ai.enabled": boolean;
  "ai.baseUrl": string;
  "ai.model": string;
  "ai.apiKey": string;
  "media.root": string;
  [key: string]: unknown;
}

export interface Exam {
  id: string;
  language_id: string;
  code: string;
  name: string;
  level_label: Level;
  sort_order: number;
  description: string;
  config: { words?: number };
  words: number;
}

export interface Meta {
  app: { name: string; nativeName: string; version: string; tagline: string };
  languages: { id: string; code: string; name: string; native_name: string }[];
  exams: Exam[];
  counts: { words: number; sentences: number };
  media: { root: string; configured: boolean };
  source: {
    id: string;
    name: string;
    source_url: string;
    license_name: string;
    license_url: string;
    attribution: string;
  };
  settings: { targets: Level[]; dailyNew: number };
}

export interface HeatmapDay {
  date: string;
  count: number;
}

export interface LevelProgress {
  level: Level;
  total: number;
  learned: number;
  pct: number;
  target: boolean;
}

export interface WordListResponse {
  items: Word[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface DailySentence {
  word: Word;
  sentence: Sentence;
}

export interface DashboardData {
  plan: {
    dailyNew: number;
    newToday: number;
    newRemaining: number;
    due: number;
    reviewToday: number;
  };
  targets: Level[];
  accuracy30: number | null;
  totalWords: number;
  totalLearned: number;
  streak: number;
  maxStreak: number;
  activeDays: number;
  heatmap: HeatmapDay[];
  recent: { date: string; total: number; correct: number }[];
  levels: LevelProgress[];
  dailySentence: DailySentence | null;
  mediaReady: boolean;
}

export interface StudyQueue {
  kind: "new" | "review";
  items: Word[];
  meta: {
    dailyNew?: number;
    newToday?: number;
    remaining?: number;
    targetLevels?: Level[];
    count?: number;
  };
}

export interface GradeResult {
  wordId: string;
  rating: number;
  dueAt: number;
  label: string;
  state: number;
  stability: number;
  difficulty: number;
  scheduledDays: number;
}

export interface QuizQuestion {
  id: string;
  type: "jp2cn" | "cn2jp" | "listening" | "spelling" | "fill";
  wordId: string;
  level: Level;
  prompt: {
    title: string;
    text?: string;
    kana?: string;
    audio?: string | null;
    segments?: Segment[];
    defSC?: string;
    hidden?: boolean;
  };
  options: { key: string; label: string; wordId: string }[];
  meta: { pos?: string; kana?: string };
}

export interface QuizGrade {
  correct: boolean;
  type: string;
  wordId: string;
  answerKey: string;
  revealed?: string;
  word?: {
    id: string;
    headword: string;
    kana: string;
    defSC: string;
    audio: string | null;
    level: Level;
    sentences: Sentence[];
  } | null;
}

export interface StatsData {
  totals: { reviews: number; newWords: number; studyMs: number; accuracy: number | null; reviews30: number };
  streak: number;
  maxStreak: number;
  activeDays: number;
  heatmap: HeatmapDay[];
  forecast: { date: string; due: number }[];
  trend: { date: string; total: number; correct: number }[];
  mastery: Record<string, number>;
  levels: LevelProgress[];
  mistakes: {
    id: string;
    count: number;
    headword: string;
    kana: string;
    level: Level;
    defSC: string;
  }[];
}

export interface AiStatus {
  configured: boolean;
  model: string;
  baseUrl: string;
  hasKey: boolean;
}
