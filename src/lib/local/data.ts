import type { AppSettings, Level, Segment, Sentence, Word } from "../types";
import { toRomaji } from "../kana";

export interface RawSentence {
  id: number;
  seq: number;
  type: string;
  kanji: string;
  segments: Segment[];
  defSC: string;
  defTC: string;
  audio: string | null;
}

export interface RawWord {
  id: string;
  idx: number;
  level: Level;
  freqClass: string | null;
  word: string;
  segments: Segment[];
  kana: string;
  pitch: string;
  pos: string;
  posLabels: string[];
  defSC: string;
  defTC: string;
  plus: string;
  plusSegments: Segment[];
  audio: string | null;
  sentences: RawSentence[];
  tags: string[];
  sortKey: number | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  "profile.name": "",
  "study.targetLevels": ["N5"],
  "study.dailyNew": 20,
  "study.dailyReview": 200,
  "study.autoAudio": true,
  "display.theme": "system",
  "display.ruby": true,
  "display.pitch": true,
  "display.reduceMotion": false,
  "display.wordSize": "md",
  "audio.ttsVoice": "",
  "audio.ttsRate": 0.95,
  "ai.enabled": false,
  "ai.baseUrl": "https://api.deepseek.com/v1",
  "ai.model": "deepseek-chat",
  "ai.apiKey": "",
  "media.root": "",
};

export interface LocalWord extends Word {
  order: number;
  rawSentences: RawSentence[];
}

export function toSentence(raw: RawSentence): Sentence {
  return {
    id: raw.id,
    seq: raw.seq,
    type: raw.type,
    kanji: raw.kanji,
    segments: raw.segments || [],
    defSC: raw.defSC || "",
    defTC: raw.defTC || "",
    audio: raw.audio || null,
  };
}

export function toWord(raw: RawWord, order: number, state: Partial<Word> = {}): LocalWord {
  const sentences = (raw.sentences || []).map(toSentence);
  return {
    id: raw.id,
    headword: raw.word,
    kana: raw.kana || "",
    romaji: toRomaji(raw.kana || raw.word),
    pitch: raw.pitch || "",
    pos: raw.pos || "",
    posLabels: raw.posLabels || [],
    defSC: raw.defSC || "",
    defTC: raw.defTC || "",
    plus: raw.plus || "",
    segments: raw.segments || [],
    plusSegments: raw.plusSegments || [],
    audio: raw.audio || null,
    level: raw.level,
    freqClass: raw.freqClass || null,
    tags: raw.tags || [],
    state: 0,
    dueAt: null,
    reps: 0,
    lapses: 0,
    stability: 0,
    difficulty: 0,
    learningSteps: 0,
    scheduledDays: 0,
    lastReviewAt: null,
    favorite: false,
    introducedAt: null,
    sentences,
    rawSentences: raw.sentences || [],
    order,
    ...state,
  };
}

export function promptSentenceOf(word: LocalWord): Sentence | null {
  const list = word.sentences || [];
  return list.find((sentence) => sentence.type === "例") || list[0] || null;
}

export function pseudoWord(id: string, headword = id): Word {
  return {
    id,
    headword,
    kana: "",
    romaji: "",
    pitch: "",
    pos: "",
    posLabels: [],
    defSC: "",
    defTC: "",
    plus: "",
    segments: [{ t: headword }],
    plusSegments: [],
    audio: null,
    level: "N5",
    freqClass: null,
    tags: [],
    state: 0,
    dueAt: null,
    reps: 0,
    lapses: 0,
    stability: 0,
    difficulty: 0,
    learningSteps: 0,
    scheduledDays: 0,
    lastReviewAt: null,
    favorite: false,
    introducedAt: null,
    sentences: [],
  };
}
