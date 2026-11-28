import { createEmptyCard, fsrs, generatorParameters, type Card } from "ts-fsrs";

import type {
  AppSettings,
  DashboardData,
  GradeResult,
  HeatmapDay,
  IntervalPreview,
  Level,
  LevelProgress,
  Meta,
  QuizGrade,
  Sentence,
  StatsData,
  StudyQueue,
  Word,
  WordListResponse,
} from "../types";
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
} from "../api-types";
import { BASE_PATH } from "../runtime";
import { toHiragana, toRomaji } from "../kana";
import { add, clear as clearStores, getAll, put, remove, STORES, type CardRow, type FavoriteRow, type MistakeRow, type ReviewRow, type SessionRow, type SettingRow } from "./db";
import { DEFAULT_SETTINGS, promptSentenceOf, toWord, type LocalWord, type RawWord } from "./data";
import { buildLocalQuiz, gradeLocalQuiz } from "./quiz";

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: false,
    enable_short_term: true,
    learning_steps: ["1m", "5m", "10m"],
    relearning_steps: ["10m"],
    maximum_interval: 3650,
    request_retention: 0.9,
  }),
);

const LEVELS: Level[] = ["N5", "N4", "N3", "N2", "N1"];

let words: LocalWord[] = [];
let byId = new Map<string, LocalWord>();
let cards = new Map<string, CardRow>();
let reviews: ReviewRow[] = [];
let sessions: SessionRow[] = [];
let favorites = new Set<string>();
let mistakes: MistakeRow[] = [];
let settings: AppSettings = { ...DEFAULT_SETTINGS };
let ready: Promise<void> | null = null;

function ensureReady(): Promise<void> {
  if (!ready) {
    ready = load().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}

async function load(): Promise<void> {
  const response = await fetch(`${BASE_PATH}data/jlpt.json`, { cache: "force-cache" });
  if (!response.ok) throw new Error(`无法加载词库（HTTP ${response.status}）`);
  const raw = (await response.json()) as RawWord[];
  words = raw.map((item, index) => toWord(item, index));
  byId = new Map(words.map((word) => [word.id, word]));

  const [cardRows, reviewRows, sessionRows, favoriteRows, mistakeRows, settingRows] = await Promise.all([
    getAll<CardRow>(STORES.cards),
    getAll<ReviewRow>(STORES.reviews),
    getAll<SessionRow>(STORES.sessions),
    getAll<FavoriteRow>(STORES.favorites),
    getAll<MistakeRow>(STORES.mistakes),
    getAll<SettingRow>(STORES.settings),
  ]);
  cards = new Map(cardRows.map((row) => [row.id, row]));
  reviews = reviewRows.sort((a, b) => a.reviewedAt - b.reviewedAt);
  sessions = sessionRows;
  favorites = new Set(favoriteRows.map((row) => row.id));
  mistakes = mistakeRows;
  const saved = settingRows.find((row) => row.key === "app")?.value as Partial<AppSettings> | undefined;
  settings = { ...DEFAULT_SETTINGS, ...(saved || {}) };
}

/* --------------------------------------------------------------- helpers */

function startOfDay(ms: number): number {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function todayStart(): number {
  return startOfDay(Date.now());
}

function dayKey(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function targets(): Level[] {
  const list = settings["study.targetLevels"];
  return Array.isArray(list) && list.length ? list : ["N5"];
}

function decorate(word: LocalWord): Word {
  const card = cards.get(word.id);
  return {
    ...word,
    state: card?.state ?? 0,
    dueAt: card?.dueAt ?? null,
    reps: card?.reps ?? 0,
    lapses: card?.lapses ?? 0,
    stability: card?.stability ?? 0,
    difficulty: card?.difficulty ?? 0,
    learningSteps: card?.learningSteps ?? 0,
    scheduledDays: card?.scheduledDays ?? 0,
    lastReviewAt: card?.lastReviewAt ?? null,
    favorite: favorites.has(word.id),
    introducedAt: card?.introducedAt ?? null,
  };
}

function cardFromRow(row?: CardRow): Card {
  if (!row) return createEmptyCard(new Date());
  return {
    due: new Date(row.dueAt),
    stability: row.stability,
    difficulty: row.difficulty,
    scheduled_days: row.scheduledDays,
    learning_steps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as Card["state"],
    last_review: row.lastReviewAt ? new Date(row.lastReviewAt) : undefined,
  };
}

function intervalLabel(due: Date, now: Date): string {
  const diff = due.getTime() - now.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes <= 1) return "1 分钟";
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} 天`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} 个月`;
  return `${Math.round(days / 365)} 年`;
}

function previewFor(card: Card): Record<string, IntervalPreview> {
  const now = new Date();
  const log = scheduler.repeat(card, now);
  const out: Record<string, IntervalPreview> = {};
  for (const rating of [1, 2, 3, 4]) {
    const entry = log[rating as 1 | 2 | 3 | 4];
    out[String(rating)] = {
      due: entry.card.due.toISOString(),
      dueAt: entry.card.due.getTime(),
      scheduledDays: entry.card.scheduled_days,
      state: entry.card.state,
      label: intervalLabel(entry.card.due, now),
    };
  }
  return out;
}

function countIntroducedToday(): number {
  const start = todayStart();
  let count = 0;
  for (const card of cards.values()) if (card.introducedAt >= start) count += 1;
  return count;
}

function heatmap(days: number): HeatmapDay[] {
  const since = startOfDay(Date.now() - (days - 1) * 86400000);
  const counts = new Map<string, number>();
  for (const review of reviews) {
    if (review.reviewedAt < since) continue;
    const key = dayKey(review.reviewedAt);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const out: HeatmapDay[] = [];
  for (let i = 0; i < days; i += 1) {
    const key = dayKey(since + i * 86400000);
    out.push({ date: key, count: counts.get(key) || 0 });
  }
  return out;
}

function streakInfo() {
  const days = new Set(reviews.map((review) => dayKey(review.reviewedAt)));
  let streak = 0;
  let cursor = startOfDay(Date.now());
  if (!days.has(dayKey(cursor))) cursor -= 86400000;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor -= 86400000;
  }
  let max = 0;
  let current = 0;
  let previous: number | null = null;
  for (const key of [...days].sort()) {
    const time = new Date(`${key}T00:00:00`).getTime();
    current = previous !== null && time - previous === 86400000 ? current + 1 : 1;
    max = Math.max(max, current);
    previous = time;
  }
  return { streak, maxStreak: max, activeDays: days.size };
}

function levelsProgress(targetLevels: Level[]): LevelProgress[] {
  const totals = new Map<Level, number>();
  for (const word of words) totals.set(word.level, (totals.get(word.level) || 0) + 1);
  const learned = new Map<Level, number>();
  for (const card of cards.values()) {
    const word = byId.get(card.id);
    if (word) learned.set(word.level, (learned.get(word.level) || 0) + 1);
  }
  return LEVELS.map((level) => {
    const total = totals.get(level) || 0;
    const done = learned.get(level) || 0;
    return {
      level,
      total,
      learned: done,
      pct: total ? Math.round((done / total) * 100) : 0,
      target: targetLevels.includes(level),
    };
  });
}

function attachPrompt(word: LocalWord): { promptSentence: Sentence | null } {
  return { promptSentence: promptSentenceOf(word) };
}

function pretestOptions(word: LocalWord, pool: LocalWord[]) {
  const seen = new Set([word.defSC]);
  const entries: { id: string; label: string }[] = [{ id: word.id, label: word.defSC }];
  for (const candidate of pool) {
    if (candidate.id === word.id || !candidate.defSC || seen.has(candidate.defSC)) continue;
    seen.add(candidate.defSC);
    entries.push({ id: candidate.id, label: candidate.defSC });
    if (entries.length >= 4) break;
  }
  for (let i = entries.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [entries[i], entries[j]] = [entries[j], entries[i]];
  }
  return {
    options: entries.map((entry, index) => ({ key: String(index), label: entry.label, wordId: entry.id })),
    answerKey: String(entries.findIndex((entry) => entry.id === word.id)),
  };
}

function previousWordCard(id: string): CardRow | undefined {
  return cards.get(id);
}

/* --------------------------------------------------------------- backend */

export const localApi: KotobaApi = {
  mode: "local",

  async meta(): Promise<Meta> {
    await ensureReady();
    return {
      app: { name: "Kotoba", nativeName: "言葉", version: "0.1.0", tagline: "离线日语自习室" },
      languages: [{ id: "ja", code: "ja", name: "日语", native_name: "日本語" }],
      exams: LEVELS.map((level, index) => ({
        id: `jlpt-${level.toLowerCase()}`,
        language_id: "ja",
        code: `JLPT_${level}`,
        name: `JLPT ${level}`,
        level_label: level,
        sort_order: index + 1,
        description: level === "N5" ? "入门：假名、基础词汇与日常表达" : "进阶词汇与表达",
        config: { words: words.filter((word) => word.level === level).length },
        words: words.filter((word) => word.level === level).length,
      })),
      counts: { words: words.length, sentences: words.reduce((sum, word) => sum + (word.sentences?.length || 0), 0) },
      media: { root: "", configured: false },
      source: {
        id: "eggrolls-jlpt10k",
        name: "egg rolls · JLPT N1-N5 一万词 v3.5",
        source_url: "https://github.com/5mdld/anki-jlpt-decks",
        license_name: "CC BY-NC 4.0",
        license_url: "https://creativecommons.org/licenses/by-nc/4.0/",
        attribution: "词条、例句、释义与音频来自 egg rolls 的 Anki 牌组（CC BY-NC 4.0），仅作个人非商业学习使用。",
      },
      settings: { targets: targets(), dailyNew: Number(settings["study.dailyNew"]) || 20 },
    };
  },

  async dashboard(): Promise<DashboardData> {
    await ensureReady();
    const now = Date.now();
    const dailyNew = Number(settings["study.dailyNew"]) || 20;
    const newToday = countIntroducedToday();
    const targetLevels = targets();
    const available = words.filter((word) => !cards.has(word.id) && targetLevels.includes(word.level)).length;
    const due = [...cards.values()].filter((card) => card.dueAt <= now).length;
    const reviewToday = reviews.filter((review) => review.reviewedAt >= todayStart()).length;
    const accuracy30Rows = reviews.filter((review) => review.reviewedAt >= now - 30 * 86400000);
    const correct30 = accuracy30Rows.filter((review) => review.rating >= 3).length;
    const streak = streakInfo();
    const recent: { date: string; total: number; correct: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const start = startOfDay(now - i * 86400000);
      const end = start + 86400000;
      const rows = reviews.filter((review) => review.reviewedAt >= start && review.reviewedAt < end);
      recent.push({ date: dayKey(start), total: rows.length, correct: rows.filter((review) => review.rating >= 3).length });
    }

    const sentenceWords = words.filter(
      (word) => targetLevels.includes(word.level) && (word.sentences || []).some((sentence) => sentence.type === "例"),
    );
    const dayNumber = Math.floor(startOfDay(now) / 86400000);
    const dailyWord = sentenceWords.length ? sentenceWords[dayNumber % sentenceWords.length] : null;
    const dailySentence = dailyWord
      ? { word: decorate(dailyWord), sentence: (dailyWord.sentences || []).find((sentence) => sentence.type === "例")! }
      : null;

    return {
      plan: {
        dailyNew,
        newToday,
        newRemaining: Math.max(0, Math.min(dailyNew - newToday, available)),
        due,
        reviewToday,
      },
      targets: targetLevels,
      accuracy30: accuracy30Rows.length ? Math.round((correct30 / accuracy30Rows.length) * 100) : null,
      totalWords: words.length,
      totalLearned: cards.size,
      streak: streak.streak,
      maxStreak: streak.maxStreak,
      activeDays: streak.activeDays,
      heatmap: heatmap(182),
      recent,
      levels: levelsProgress(targetLevels),
      dailySentence,
      mediaReady: false,
    };
  },

  async stats(): Promise<StatsData> {
    await ensureReady();
    const now = Date.now();
    const targetLevels = targets();
    const totalReviews = reviews.length;
    const correct = reviews.filter((review) => review.rating >= 3).length;
    const forecast: { date: string; due: number }[] = [];
    for (let i = 0; i < 7; i += 1) {
      const dayStart = startOfDay(now) + i * 86400000;
      const dayEnd = dayStart + 86400000;
      const due = i === 0
        ? [...cards.values()].filter((card) => card.dueAt <= now).length
        : [...cards.values()].filter((card) => card.dueAt >= dayStart && card.dueAt < dayEnd).length;
      forecast.push({ date: dayKey(dayStart), due });
    }
    const trend: { date: string; total: number; correct: number }[] = [];
    for (let i = 13; i >= 0; i -= 1) {
      const start = startOfDay(now - i * 86400000);
      const end = start + 86400000;
      const rows = reviews.filter((review) => review.reviewedAt >= start && review.reviewedAt < end);
      trend.push({ date: dayKey(start), total: rows.length, correct: rows.filter((review) => review.rating >= 3).length });
    }
    const mastery: Record<string, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    for (const card of cards.values()) mastery[String(card.state)] = (mastery[String(card.state)] || 0) + 1;
    const mistakeCounts = new Map<string, number>();
    for (const mistake of mistakes) {
      if (mistake.resolvedAt) continue;
      mistakeCounts.set(mistake.wordId, (mistakeCounts.get(mistake.wordId) || 0) + 1);
    }
    const topMistakes = [...mistakeCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id, count]) => {
        const word = byId.get(id);
        return {
          id,
          count,
          headword: word?.headword || id,
          kana: word?.kana || "",
          level: word?.level || ("N5" as Level),
          defSC: word?.defSC || "",
        };
      });
    const streak = streakInfo();
    return {
      totals: {
        reviews: totalReviews,
        newWords: cards.size,
        studyMs: sessions.reduce((sum, session) => sum + (session.durationMs || 0), 0),
        accuracy: totalReviews ? Math.round((correct / totalReviews) * 100) : null,
        reviews30: reviews.filter((review) => review.reviewedAt >= now - 30 * 86400000).length,
      },
      streak: streak.streak,
      maxStreak: streak.maxStreak,
      activeDays: streak.activeDays,
      heatmap: heatmap(365),
      forecast,
      trend,
      mastery,
      levels: levelsProgress(targetLevels),
      mistakes: topMistakes,
    };
  },

  async words(query: WordQuery): Promise<WordListResponse> {
    await ensureReady();
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(8, Number(query.pageSize) || 40));
    const q = String(query.q || "").trim().toLowerCase();
    const level = String(query.level || "all").toUpperCase();
    const freq = String(query.freq || "all");
    const pos = String(query.pos || "all");
    const tag = String(query.tag || "").trim();
    const status = String(query.status || "all");
    const sort = String(query.sort || "default");
    const filtered = words.filter((word) => {
      if (q) {
        const haystack = `${word.headword} ${word.kana} ${word.romaji} ${word.defSC} ${word.defTC}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (/^N[1-5]$/.test(level) && word.level !== level) return false;
      if (["高频", "中频", "低频"].includes(freq) && word.freqClass !== freq) return false;
      if (pos !== "all" && !word.posLabels.join(",").includes(pos) && !word.pos.includes(pos)) return false;
      if (tag && !word.tags.some((item) => item.includes(tag))) return false;
      const card = cards.get(word.id);
      if (status === "new" && card) return false;
      if (status === "learning" && card?.state !== 1) return false;
      if (status === "review" && card?.state !== 2) return false;
      if (status === "relearning" && card?.state !== 3) return false;
      if (status === "favorite" && !favorites.has(word.id)) return false;
      return true;
    });
    const sorters: Record<string, (a: LocalWord, b: LocalWord) => number> = {
      default: (a, b) => a.order - b.order,
      frequency: (a, b) => {
        const rank = (value: string | null) => (value === "高频" ? 0 : value === "中频" ? 1 : value === "低频" ? 2 : 3);
        return rank(a.freqClass) - rank(b.freqClass) || a.order - b.order;
      },
      kana: (a, b) => a.kana.localeCompare(b.kana, "ja"),
      newest: (a, b) => (cards.get(b.id)?.introducedAt || 0) - (cards.get(a.id)?.introducedAt || 0) || a.order - b.order,
    };
    filtered.sort(sorters[sort] || sorters.default);
    const total = filtered.length;
    const slice = filtered.slice((page - 1) * pageSize, page * pageSize);
    return {
      items: slice.map(decorate),
      total,
      page,
      pageSize,
      hasMore: page * pageSize < total,
    };
  },

  async facets(): Promise<Facets> {
    await ensureReady();
    const levelCounts = new Map<string, number>();
    const freqCounts = new Map<string, number>();
    const posCounts = new Map<string, number>();
    for (const word of words) {
      levelCounts.set(word.level, (levelCounts.get(word.level) || 0) + 1);
      if (word.freqClass) freqCounts.set(word.freqClass, (freqCounts.get(word.freqClass) || 0) + 1);
      posCounts.set(word.pos, (posCounts.get(word.pos) || 0) + 1);
    }
    return {
      levels: [...levelCounts.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([level, n]) => ({ level: level as Level, n })),
      freqs: [...freqCounts.entries()].map(([freq, n]) => ({ freq, n })),
      pos: [...posCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([pos, n]) => ({ pos, n })),
    };
  },

  async word(id: string): Promise<Word & { schedule: Record<string, IntervalPreview> | null }> {
    await ensureReady();
    const word = byId.get(id);
    if (!word) throw new Error("词条不存在");
    const card = cards.get(id);
    return { ...decorate(word), schedule: card ? previewFor(cardFromRow(card)) : null };
  },

  async favorite(id: string): Promise<{ favorite: boolean }> {
    await ensureReady();
    if (!byId.has(id)) throw new Error("词条不存在");
    if (favorites.has(id)) {
      favorites.delete(id);
      await remove(STORES.favorites, id);
      return { favorite: false };
    }
    favorites.add(id);
    await put<FavoriteRow>(STORES.favorites, { id, createdAt: Date.now() });
    return { favorite: true };
  },

  async queue(kind: "new" | "review", limit = 20): Promise<StudyQueue> {
    await ensureReady();
    const now = Date.now();
    const targetLevels = targets();
    if (kind === "new") {
      const dailyNew = Number(settings["study.dailyNew"]) || 20;
      const newToday = countIntroducedToday();
      const allowance = Math.max(0, dailyNew - newToday);
      const requested = Math.min(100, Math.max(1, limit));
      const rows = words
        .filter((word) => !cards.has(word.id) && targetLevels.includes(word.level))
        .slice(0, Math.min(requested, allowance));
      const pool = words.filter((word) => targetLevels.includes(word.level) && word.defSC);
      const empty = previewFor(createEmptyCard(new Date()));
      const items = rows.map((word) => ({
        ...decorate(word),
        ...attachPrompt(word),
        pretest: pretestOptions(word, pool),
        preview: empty,
      }));
      return {
        kind,
        items,
        meta: {
          dailyNew,
          newToday,
          remaining: Math.max(0, allowance - rows.length),
          targetLevels,
        },
      };
    }
    const requested = Math.min(200, Math.max(1, limit));
    const due = [...cards.values()]
      .filter((card) => card.dueAt <= now)
      .sort((a, b) => a.dueAt - b.dueAt)
      .slice(0, requested);
    const items = due
      .map((card) => {
        const word = byId.get(card.id);
        if (!word) return null;
        return {
          ...decorate(word),
          ...attachPrompt(word),
          preview: previewFor(cardFromRow(card)),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    return { kind, items, meta: { count: items.length } };
  },

  async grade(payload: GradePayload): Promise<GradeResult> {
    await ensureReady();
    const word = byId.get(payload.wordId);
    if (!word) throw new Error("词条不存在");
    const rating = Number(payload.rating);
    if (![1, 2, 3, 4].includes(rating)) throw new Error("rating 必须是 1-4");
    const now = new Date();
    const existing = cards.get(payload.wordId);
    const before = existing
      ? existing
      : {
          id: payload.wordId,
          state: 0,
          stability: 0,
          difficulty: 0,
          dueAt: now.getTime(),
          lastReviewAt: null,
          reps: 0,
          lapses: 0,
          learningSteps: 0,
          scheduledDays: 0,
          elapsedDays: 0,
          introducedAt: now.getTime(),
          updatedAt: now.getTime(),
        };
    const card = cardFromRow(existing);
    const log = scheduler.repeat(card, now);
    const entry = log[rating as 1 | 2 | 3 | 4];
    if (!entry) throw new Error("无法计算复习计划");
    const next = entry.card;
    const elapsedDays = existing?.lastReviewAt
      ? Math.max(0, Math.round((now.getTime() - existing.lastReviewAt) / 86400000))
      : 0;
    const row: CardRow = {
      id: payload.wordId,
      state: next.state,
      stability: next.stability,
      difficulty: next.difficulty,
      dueAt: next.due.getTime(),
      lastReviewAt: now.getTime(),
      reps: next.reps,
      lapses: next.lapses,
      learningSteps: next.learning_steps ?? 0,
      scheduledDays: next.scheduled_days ?? 0,
      elapsedDays,
      introducedAt: before.introducedAt,
      updatedAt: now.getTime(),
    };
    const review: ReviewRow = {
      wordId: payload.wordId,
      rating,
      mode: payload.mode || "study",
      reviewedAt: now.getTime(),
      durationMs: Math.max(0, Math.min(600000, Number(payload.durationMs) || 0)),
      stateBefore: before.state,
      stateAfter: next.state,
      stabilityBefore: before.stability,
      stabilityAfter: next.stability,
      difficultyBefore: before.difficulty,
      difficultyAfter: next.difficulty,
      scheduledDays: next.scheduled_days ?? 0,
      elapsedDays,
    };
    await put(STORES.cards, row);
    review.id = await add(STORES.reviews, review);
    cards.set(payload.wordId, row);
    reviews.push(review);
    return {
      wordId: payload.wordId,
      rating,
      dueAt: row.dueAt,
      label: intervalLabel(next.due, now),
      state: next.state,
      stability: next.stability,
      difficulty: next.difficulty,
      scheduledDays: row.scheduledDays,
    };
  },

  async session(payload: SessionPayload): Promise<{ ok: boolean }> {
    await ensureReady();
    const row: SessionRow = { ...payload };
    row.id = await add(STORES.sessions, row);
    sessions.push(row);
    return { ok: true };
  },

  async quiz(params: QuizParams) {
    await ensureReady();
    const levels = (params.levels ? params.levels.split(",").map((value) => value.trim().toUpperCase()) : targets())
      .filter((value): value is Level => /^N[1-5]$/.test(value));
    const result = buildLocalQuiz(words, {
      levels: levels.length ? levels : targets(),
      count: Math.min(30, Math.max(1, Number(params.count) || 10)),
      types: String(params.types || "jp2cn,cn2jp,listening,spelling,fill").split(",").map((value) => value.trim()),
    });
    return result;
  },

  async quizGrade(id: string, answer: string): Promise<QuizGrade> {
    await ensureReady();
    const result = gradeLocalQuiz(id, answer);
    if ("error" in result) throw new Error(result.error);
    const word = byId.get(result.wordId);
    if (!result.correct && word) {
      const mistake: MistakeRow = {
        wordId: word.id,
        questionType: result.type,
        createdAt: Date.now(),
        resolvedAt: null,
      };
      mistake.id = await add(STORES.mistakes, mistake);
      mistakes.push(mistake);
    }
    return {
      correct: result.correct,
      type: result.type,
      wordId: result.wordId,
      answerKey: result.answerKey,
      revealed: result.revealed,
      word: word
        ? {
            id: word.id,
            headword: word.headword,
            kana: word.kana,
            defSC: word.defSC,
            audio: word.audio,
            level: word.level,
            sentences: (word.sentences || []).slice(0, 2),
          }
        : null,
    };
  },

  async settings(): Promise<SettingsResponse> {
    await ensureReady();
    return {
      settings: { ...settings, "ai.apiKey": "" },
      hasApiKey: false,
      media: { root: "", defaultRoot: "" },
    };
  },

  async saveSettings(patch: Partial<AppSettings>): Promise<{ ok: boolean; settings: AppSettings }> {
    await ensureReady();
    const next = { ...settings, ...patch };
    // Offline builds never call a model; do not persist a key the user may paste.
    next["ai.apiKey"] = "";
    if (Array.isArray(next["study.targetLevels"])) {
      const levels = next["study.targetLevels"].filter((level) => /^N[1-5]$/.test(level));
      next["study.targetLevels"] = levels.length ? levels : ["N5"];
    }
    if (typeof next["study.dailyNew"] === "number") next["study.dailyNew"] = Math.min(200, Math.max(1, next["study.dailyNew"]));
    if (typeof next["study.dailyReview"] === "number") next["study.dailyReview"] = Math.min(500, Math.max(10, next["study.dailyReview"]));
    settings = next;
    await put<SettingRow>(STORES.settings, { key: "app", value: settings });
    return { ok: true, settings: { ...settings, "ai.apiKey": "" } };
  },

  async testAi(): Promise<{ ok: boolean; content: string; model: string }> {
    throw new Error("离线版不连接在线模型；请使用本地词条讲解，或在开发版（npm start）里配置 AI。");
  },

  async aiStatus() {
    return { configured: false, model: "", baseUrl: "", hasKey: false };
  },

  async aiChat(_messages: ChatMessage[]): Promise<{ content: string; model: string }> {
    throw new Error("离线版不连接在线模型；请使用本地词条讲解，或在开发版（npm start）里配置 AI。");
  },

  async aiHistory() {
    return { items: [] };
  },

  async aiClear() {
    return { ok: true };
  },

  async explain(wordId: string): Promise<{ text: string; word: Word }> {
    await ensureReady();
    const word = byId.get(wordId);
    if (!word) throw new Error("词条不存在");
    const lines: string[] = [];
    lines.push(`【${word.headword}】${word.kana ? `（${word.kana}）` : ""}${word.pitch ? ` 音调 ${word.pitch}` : ""}`);
    lines.push(`词性：${word.posLabels?.join("、") || word.pos || "未标注"} · 等级：${word.level}${word.freqClass ? ` · ${word.freqClass}` : ""}`);
    lines.push(`释义：${word.defSC || "暂无"}`);
    if (word.plus) lines.push(`补充：${word.plus}`);
    const examples = (word.sentences || []).filter((sentence) => sentence.type === "例").slice(0, 2);
    if (examples.length) {
      lines.push("例句：");
      for (const sentence of examples) lines.push(`· ${sentence.kanji}${sentence.defSC ? ` —— ${sentence.defSC}` : ""}`);
    }
    const related = (word.sentences || []).filter((sentence) => sentence.type === "関").slice(0, 2);
    const antonym = (sentence: Sentence) => sentence.type === "対";
    const antonyms = (word.sentences || []).filter(antonym).slice(0, 2);
    if (related.length) lines.push(`近义/关联：${related.map((sentence) => sentence.kanji).join("、")}`);
    if (antonyms.length) lines.push(`反义：${antonyms.map((sentence) => sentence.kanji).join("、")}`);
    lines.push("提示：先回忆读音和意思，再对照例句朗读一遍；把不熟的词加入收藏，第二天再自测。");
    return { text: lines.join("\n"), word: decorate(word) };
  },

  async mediaStatus(): Promise<MediaStatus> {
    return { root: "", configured: false, defaultRoot: "", files: 0 };
  },

  async reset(scope: "progress" | "all"): Promise<{ ok: boolean }> {
    await ensureReady();
    const stores: string[] = [STORES.cards, STORES.reviews, STORES.sessions, STORES.mistakes];
    if (scope === "all") stores.push(STORES.favorites, STORES.settings);
    await clearStores(stores);
    cards.clear();
    reviews = [];
    sessions = [];
    mistakes = [];
    if (scope === "all") {
      favorites.clear();
      settings = { ...DEFAULT_SETTINGS };
    }
    return { ok: true };
  },

  async exportBackup(): Promise<Blob> {
    await ensureReady();
    const { "ai.apiKey": _apiKey, ...safeSettings } = settings;
    const payload = {
      app: { name: "Kotoba", version: "0.1.0-local" },
      exportedAt: new Date().toISOString(),
      settings: safeSettings,
      cards: [...cards.values()],
      reviews,
      sessions,
      favorites: [...favorites].map((id) => ({ id })),
      mistakes,
    };
    return new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  },
};

/** Exposed for tests/debugging; not used by the UI directly. */
export function localWord(id: string): LocalWord | undefined {
  return byId.get(id);
}
