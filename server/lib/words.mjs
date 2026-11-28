import { all, get } from "../db.mjs";

function parseJson(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function mapWord(row, opts = {}) {
  if (!row) return null;
  const word = {
    id: row.id,
    headword: row.headword,
    kana: row.kana,
    romaji: row.romaji,
    pitch: row.pitch,
    pos: row.pos,
    posLabels: parseJson(row.pos_labels, []),
    defSC: row.def_sc,
    defTC: row.def_tc,
    plus: row.plus,
    segments: parseJson(row.segments, []),
    plusSegments: parseJson(row.plus_segments, []),
    audio: row.audio,
    level: row.jlpt_level,
    freqClass: row.frequency_class,
    tags: parseJson(row.tags, []),
    state: row.state ?? 0,
    dueAt: row.due_at ?? null,
    reps: row.reps ?? 0,
    lapses: row.lapses ?? 0,
    stability: row.stability ?? 0,
    difficulty: row.difficulty ?? 0,
    learningSteps: row.learning_steps ?? 0,
    scheduledDays: row.scheduled_days ?? 0,
    lastReviewAt: row.last_review_at ?? null,
    favorite: Boolean(row.favorite),
    introducedAt: row.introduced_at ?? null,
  };
  if (opts.withSentences) {
    word.sentences = all(
      "SELECT * FROM sentences WHERE vocabulary_id = ? ORDER BY seq",
      row.id,
    ).map((s) => ({
      id: s.id,
      seq: s.seq,
      type: s.type,
      kanji: s.kanji,
      segments: parseJson(s.segments, []),
      defSC: s.def_sc,
      defTC: s.def_tc,
      audio: s.audio,
    }));
  }
  return word;
}

export function getWord(id) {
  const row = get(
    `SELECT v.*, uv.state, uv.due_at, uv.reps, uv.lapses, uv.introduced_at,
            CASE WHEN f.vocabulary_id IS NULL THEN 0 ELSE 1 END AS favorite
       FROM vocabulary v
       LEFT JOIN user_vocabulary uv ON uv.vocabulary_id = v.id
       LEFT JOIN favorites f ON f.vocabulary_id = v.id
      WHERE v.id = ?`,
    id,
  );
  return mapWord(row, { withSentences: true });
}

export function getSettingsForQueue() {
  const rows = all("SELECT key, value FROM settings");
  const settings = {};
  for (const row of rows) {
    try {
      settings[row.key] = JSON.parse(row.value);
    } catch {
      settings[row.key] = row.value;
    }
  }
  return settings;
}

export function todayStart(now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function countIntroducedToday(now = Date.now()) {
  return get("SELECT COUNT(*) AS n FROM user_vocabulary WHERE introduced_at >= ?", todayStart(now))?.n ?? 0;
}

export function countReviewedToday(now = Date.now()) {
  return get("SELECT COUNT(*) AS n FROM review_records WHERE reviewed_at >= ?", todayStart(now))?.n ?? 0;
}

/** New cards never seen before, restricted to the learner's target levels. */
export function newQueue({ levels, limit, now = Date.now() }) {
  const lv = levels && levels.length ? levels : ["N5", "N4", "N3", "N2", "N1"];
  const placeholders = lv.map(() => "?").join(",");
  return all(
    `SELECT v.* FROM vocabulary v
      LEFT JOIN user_vocabulary uv ON uv.vocabulary_id = v.id
     WHERE uv.vocabulary_id IS NULL AND v.jlpt_level IN (${placeholders})
     ORDER BY v.sort_order ASC
     LIMIT ?`,
    ...lv,
    limit,
  ).map((row) => mapWord(row));
}

export function reviewQueue({ limit, now = Date.now() }) {
  return all(
    `SELECT v.*, uv.state, uv.due_at, uv.reps, uv.lapses, uv.introduced_at,
            uv.stability, uv.difficulty, uv.learning_steps, uv.scheduled_days, uv.last_review_at,
            CASE WHEN f.vocabulary_id IS NULL THEN 0 ELSE 1 END AS favorite
       FROM user_vocabulary uv
       JOIN vocabulary v ON v.id = uv.vocabulary_id
       LEFT JOIN favorites f ON f.vocabulary_id = v.id
      WHERE uv.due_at <= ?
      ORDER BY uv.due_at ASC
      LIMIT ?`,
    now,
    limit,
  ).map((row) => mapWord(row));
}

/** Add four definition choices for the "先测后学" step. */
export function attachPretest(words, levels) {
  if (!words.length) return words;
  const lv = levels && levels.length ? levels : ["N5", "N4", "N3", "N2", "N1"];
  const placeholders = lv.map(() => "?").join(",");
  const pool = all(
    `SELECT id, def_sc FROM vocabulary WHERE jlpt_level IN (${placeholders}) ORDER BY RANDOM() LIMIT 400`,
    ...lv,
  ).map((row) => ({ id: row.id, defSC: row.def_sc }));
  return words.map((word) => {
    const seen = new Set([word.defSC]);
    const candidates = [...pool];
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    const distractors = [];
    for (const candidate of candidates) {
      if (candidate.id === word.id || !candidate.defSC || seen.has(candidate.defSC)) continue;
      seen.add(candidate.defSC);
      distractors.push(candidate);
      if (distractors.length >= 3) break;
    }
    const entries = [{ id: word.id, defSC: word.defSC }, ...distractors];
    for (let i = entries.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [entries[i], entries[j]] = [entries[j], entries[i]];
    }
    return {
      ...word,
      pretest: {
        options: entries.map((entry, index) => ({ key: String(index), label: entry.defSC, wordId: entry.id })),
        answerKey: String(entries.findIndex((entry) => entry.id === word.id)),
      },
    };
  });
}

/** Attach a representative example sentence for pre-test prompts. */
export function attachPrompts(words) {
  if (!words.length) return words;
  const ids = words.map((w) => w.id);
  const rows = all(
    `SELECT * FROM sentences WHERE vocabulary_id IN (${ids.map(() => "?").join(",")}) ORDER BY seq`,
    ...ids,
  );
  const byWord = new Map();
  for (const row of rows) {
    if (!byWord.has(row.vocabulary_id)) byWord.set(row.vocabulary_id, []);
    byWord.get(row.vocabulary_id).push(row);
  }
  return words.map((w) => {
    const list = byWord.get(w.id) || [];
    const example = list.find((s) => s.type === "例") || list[0];
    return {
      ...w,
      sentences: list.map((s) => ({
        id: s.id,
        seq: s.seq,
        type: s.type,
        kanji: s.kanji,
        segments: parseJson(s.segments, []),
        defSC: s.def_sc,
        defTC: s.def_tc,
        audio: s.audio,
      })),
      promptSentence: example
        ? {
            id: example.id,
            type: example.type,
            kanji: example.kanji,
            segments: parseJson(example.segments, []),
            defSC: example.def_sc,
            audio: example.audio,
          }
        : null,
    };
  });
}
