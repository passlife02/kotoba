import fs from "node:fs";
import path from "node:path";

import express from "express";

import { APP, DEFAULT_MEDIA_ROOT, HOST, PORT, ROOT } from "./config.mjs";
import {
  all,
  db,
  get,
  getSettings,
  run,
  seedIfEmpty,
  setSettings,
  transaction,
  aiConfigured,
} from "./db.mjs";
import { gradeCard, previewCard, rowToCard, RATING } from "./lib/srs.mjs";
import {
  attachPretest,
  attachPrompts,
  countIntroducedToday,
  countReviewedToday,
  getWord,
  mapWord,
  newQueue,
  reviewQueue,
  todayStart,
} from "./lib/words.mjs";
import { buildQuiz, gradeQuiz } from "./lib/quiz.mjs";
import { chatCompletion, localExplanation } from "./lib/ai.mjs";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

const startedAt = Date.now();
seedIfEmpty({ log: console.log });

/* ------------------------------------------------------------------ utils */

function resolveMediaRoot() {
  const settings = getSettings();
  const root = settings["media.root"] || DEFAULT_MEDIA_ROOT;
  return root && fs.existsSync(root) ? root : "";
}

function dayKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function levelsFrom(value, fallback = ["N5", "N4", "N3", "N2", "N1"]) {
  if (!value) return fallback;
  const list = String(value)
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^N[1-5]$/.test(s));
  return list.length ? list : fallback;
}

function heatmap(days = 365) {
  const since = startOfDay(Date.now() - (days - 1) * 86400000);
  const rows = all(
    "SELECT reviewed_at FROM review_records WHERE reviewed_at >= ? ORDER BY reviewed_at",
    since,
  );
  const counts = new Map();
  for (const row of rows) {
    const key = dayKey(row.reviewed_at);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const out = [];
  for (let i = 0; i < days; i += 1) {
    const ms = since + i * 86400000;
    const key = dayKey(ms);
    out.push({ date: key, count: counts.get(key) || 0 });
  }
  return out;
}

function streakInfo() {
  const rows = all("SELECT DISTINCT reviewed_at FROM review_records ORDER BY reviewed_at DESC");
  const days = new Set(rows.map((r) => dayKey(r.reviewed_at)));
  let streak = 0;
  let cursor = startOfDay(Date.now());
  if (!days.has(dayKey(cursor))) cursor -= 86400000;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor -= 86400000;
  }
  let max = 0;
  let current = 0;
  let prev = null;
  for (const key of [...days].sort()) {
    const t = new Date(`${key}T00:00:00`).getTime();
    current = prev !== null && t - prev === 86400000 ? current + 1 : 1;
    max = Math.max(max, current);
    prev = t;
  }
  return { streak, maxStreak: max, activeDays: days.size };
}

function levelProgress(targetLevels) {
  const exams = all("SELECT level_label, config_json FROM exams ORDER BY sort_order");
  const totals = new Map(
    all("SELECT jlpt_level AS level, COUNT(*) AS n FROM vocabulary GROUP BY jlpt_level").map((r) => [r.level, r.n]),
  );
  const learned = new Map(
    all("SELECT v.jlpt_level AS level, COUNT(*) AS n FROM user_vocabulary uv JOIN vocabulary v ON v.id = uv.vocabulary_id GROUP BY v.jlpt_level").map(
      (r) => [r.level, r.n],
    ),
  );
  return exams.map((exam) => {
    const total = totals.get(exam.level_label) || 0;
    const done = learned.get(exam.level_label) || 0;
    return {
      level: exam.level_label,
      total,
      learned: done,
      pct: total ? Math.round((done / total) * 100) : 0,
      target: targetLevels.includes(exam.level_label),
    };
  });
}

function dailySentence(settings) {
  const levels = Array.isArray(settings["study.targetLevels"]) && settings["study.targetLevels"].length
    ? settings["study.targetLevels"]
    : ["N5", "N4", "N3", "N2", "N1"];
  const placeholders = levels.map(() => "?").join(",");
  const ids = all(
    `SELECT v.id FROM vocabulary v
      JOIN sentences s ON s.vocabulary_id = v.id AND s.type = '例'
     WHERE v.jlpt_level IN (${placeholders})
     GROUP BY v.id ORDER BY v.sort_order`,
    ...levels,
  );
  if (!ids.length) return null;
  const dayNumber = Math.floor(startOfDay(Date.now()) / 86400000);
  const picked = ids[dayNumber % ids.length];
  const word = getWord(picked.id);
  const sentence = (word?.sentences || []).find((s) => s.type === "例") || word?.sentences?.[0];
  return { word, sentence };
}

function currentDailyPlan(settings) {
  const dailyNew = Number(settings["study.dailyNew"]) || 20;
  const newToday = countIntroducedToday();
  const due = get("SELECT COUNT(*) AS n FROM user_vocabulary WHERE due_at <= ?", Date.now())?.n ?? 0;
  const newAvailable = get(
    `SELECT COUNT(*) AS n FROM vocabulary v LEFT JOIN user_vocabulary uv ON uv.vocabulary_id = v.id
      WHERE uv.vocabulary_id IS NULL AND v.jlpt_level IN (${(settings["study.targetLevels"] || ["N5"]).map(() => "?").join(",")})`,
    ...(settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : ["N5"]),
  )?.n ?? 0;
  return {
    dailyNew,
    newToday,
    newRemaining: Math.max(0, Math.min(dailyNew - newToday, newAvailable)),
    due,
    reviewToday: countReviewedToday(),
  };
}

/* ------------------------------------------------------------------- meta */

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, uptimeMs: Date.now() - startedAt, app: APP.name });
});

app.get("/api/meta", (_req, res) => {
  const settings = getSettings();
  const counts = get("SELECT COUNT(*) AS words FROM vocabulary");
  const sentences = get("SELECT COUNT(*) AS n FROM sentences");
  const mediaRoot = resolveMediaRoot();
  const languages = all("SELECT * FROM languages");
  const exams = all("SELECT * FROM exams ORDER BY sort_order").map((exam) => {
    const words = get("SELECT COUNT(*) AS n FROM vocabulary WHERE exam_id = ?", exam.id)?.n ?? 0;
    return { ...exam, config: exam.config_json ? JSON.parse(exam.config_json) : {}, words };
  });
  res.json({
    app: APP,
    languages,
    exams,
    counts: { words: counts?.words ?? 0, sentences: sentences?.n ?? 0 },
    media: { root: mediaRoot, configured: Boolean(mediaRoot) },
    source: get("SELECT * FROM content_sources WHERE id = 'eggrolls-jlpt10k'"),
    settings: {
      targets: settings["study.targetLevels"],
      dailyNew: settings["study.dailyNew"],
    },
  });
});

/* ------------------------------------------------------------------ words */

app.get("/api/words", (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const pageSize = Math.min(100, Math.max(8, Number(req.query.pageSize) || 40));
  const q = String(req.query.q || "").trim();
  const level = String(req.query.level || "all").toUpperCase();
  const freq = String(req.query.freq || "all");
  const pos = String(req.query.pos || "all");
  const tag = String(req.query.tag || "").trim();
  const status = String(req.query.status || "all");
  const sort = String(req.query.sort || "default");

  const where = ["1 = 1"];
  const params = [];
  if (q) {
    where.push("(v.headword LIKE ? OR v.kana LIKE ? OR v.romaji LIKE ? OR v.def_sc LIKE ? OR v.def_tc LIKE ?)");
    for (let i = 0; i < 5; i += 1) params.push(`%${q}%`);
  }
  if (/^N[1-5]$/.test(level)) {
    where.push("v.jlpt_level = ?");
    params.push(level);
  }
  if (["高频", "中频", "低频"].includes(freq)) {
    where.push("v.frequency_class = ?");
    params.push(freq);
  }
  if (pos !== "all") {
    where.push("v.pos_labels LIKE ?");
    params.push(`%${pos}%`);
  }
  if (tag) {
    where.push("v.tags LIKE ?");
    params.push(`%${tag}%`);
  }
  if (status === "new") where.push("uv.vocabulary_id IS NULL");
  if (status === "learning") where.push("uv.state = 1");
  if (status === "review") where.push("uv.state = 2");
  if (status === "relearning") where.push("uv.state = 3");
  if (status === "learning_all") where.push("uv.state IN (1, 3)");
  if (status === "favorite") where.push("f.vocabulary_id IS NOT NULL");

  const orderBy =
    sort === "frequency"
      ? "CASE v.frequency_class WHEN '高频' THEN 0 WHEN '中频' THEN 1 WHEN '低频' THEN 2 ELSE 3 END, v.sort_order"
      : sort === "kana"
        ? "v.kana ASC"
        : sort === "newest"
          ? "uv.introduced_at DESC NULLS LAST, v.sort_order"
          : "v.sort_order ASC";

  const join = `
    FROM vocabulary v
    LEFT JOIN user_vocabulary uv ON uv.vocabulary_id = v.id
    LEFT JOIN favorites f ON f.vocabulary_id = v.id
    WHERE ${where.join(" AND ")}
  `;
  const total = get(`SELECT COUNT(*) AS n ${join}`, ...params)?.n ?? 0;
  const rows = all(
    `SELECT v.*, uv.state, uv.due_at, uv.reps, uv.lapses, uv.introduced_at,
            CASE WHEN f.vocabulary_id IS NULL THEN 0 ELSE 1 END AS favorite
     ${join}
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    (page - 1) * pageSize,
  );
  res.json({
    items: rows.map((row) => mapWord(row)),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  });
});

app.get("/api/words/facets", (_req, res) => {
  const levels = all("SELECT jlpt_level AS level, COUNT(*) AS n FROM vocabulary GROUP BY jlpt_level ORDER BY level DESC");
  const freqs = all("SELECT frequency_class AS freq, COUNT(*) AS n FROM vocabulary WHERE frequency_class IS NOT NULL GROUP BY frequency_class");
  const pos = all("SELECT pos, COUNT(*) AS n FROM vocabulary GROUP BY pos ORDER BY n DESC LIMIT 24");
  res.json({ levels, freqs, pos });
});

app.get("/api/words/:id", (req, res) => {
  const word = getWord(req.params.id);
  if (!word) return res.status(404).json({ error: "词条不存在" });
  const uv = get("SELECT * FROM user_vocabulary WHERE vocabulary_id = ?", req.params.id);
  const card = rowToCard(uv);
  res.json({
    ...word,
    schedule: uv
      ? { ...previewCard(card), dueAt: uv.due_at, state: uv.state, reps: uv.reps, lapses: uv.lapses }
      : null,
  });
});

app.post("/api/words/:id/favorite", (req, res) => {
  const exists = get("SELECT 1 AS ok FROM vocabulary WHERE id = ?", req.params.id);
  if (!exists) return res.status(404).json({ error: "词条不存在" });
  const current = get("SELECT 1 AS ok FROM favorites WHERE vocabulary_id = ?", req.params.id);
  if (current) {
    run("DELETE FROM favorites WHERE vocabulary_id = ?", req.params.id);
    return res.json({ favorite: false });
  }
  run("INSERT INTO favorites(vocabulary_id, created_at) VALUES (?, ?)", req.params.id, Date.now());
  return res.json({ favorite: true });
});

/* ------------------------------------------------------------------ study */

app.get("/api/study/queue", (req, res) => {
  const settings = getSettings();
  const kind = req.query.kind === "review" ? "review" : "new";
  const requested = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  if (kind === "new") {
    const dailyNew = Number(settings["study.dailyNew"]) || 20;
    const newToday = countIntroducedToday();
    const allowance = Math.max(0, dailyNew - newToday);
    const limit = Math.min(requested, allowance);
    const targets = settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : ["N5"];
    const rows = newQueue({ levels: targets, limit: Math.max(limit, 0) });
    const now = new Date();
    const emptyPreview = previewCard(rowToCard(null, now));
    res.json({
      kind,
      items: attachPretest(
        attachPrompts(rows.map((w) => ({ ...w, state: 0 }))),
        targets,
      ).map((word) => ({ ...word, preview: emptyPreview })),
      meta: {
        dailyNew,
        newToday,
        remaining: Math.max(0, allowance - rows.length),
        targetLevels: targets,
      },
    });
    return;
  }
  const limit = Math.min(200, requested);
  const rows = reviewQueue({ limit }).map((w) => ({ ...w, state: w.state ?? 2 }));
  const items = attachPrompts(rows).map((word) => ({
    ...word,
    preview: previewCard(
      rowToCard({
        due_at: word.dueAt,
        stability: word.stability,
        difficulty: word.difficulty,
        scheduled_days: word.scheduledDays,
        reps: word.reps,
        lapses: word.lapses,
        learning_steps: word.learningSteps,
        state: word.state,
        last_review_at: word.lastReviewAt,
      }),
    ),
  }));
  res.json({ kind, items, meta: { count: rows.length } });
});

app.post("/api/study/grade", (req, res) => {
  const wordId = String(req.body?.wordId || "");
  const rating = Number(req.body?.rating);
  const mode = String(req.body?.mode || "study");
  const durationMs = Math.max(0, Math.min(600000, Number(req.body?.durationMs) || 0));
  if (!get("SELECT 1 AS ok FROM vocabulary WHERE id = ?", wordId)) {
    return res.status(404).json({ error: "词条不存在" });
  }
  if (![1, 2, 3, 4].includes(rating)) {
    return res.status(400).json({ error: "rating 必须是 1-4" });
  }
  const now = new Date();
  const existing = get("SELECT * FROM user_vocabulary WHERE vocabulary_id = ?", wordId);
  const card = rowToCard(existing, now);
  let result;
  try {
    result = gradeCard(card, rating, now);
  } catch (err) {
    return res.status(500).json({ error: `调度失败：${err.message}` });
  }
  const next = result.card;
  const before = existing || {
    state: 0,
    stability: 0,
    difficulty: 0,
    due_at: now.getTime(),
    reps: 0,
    lapses: 0,
    learning_steps: 0,
    scheduled_days: 0,
    elapsed_days: 0,
    introduced_at: null,
  };
  transaction(() => {
    run(
      `INSERT INTO user_vocabulary(vocabulary_id, state, stability, difficulty, due_at, last_review_at,
        reps, lapses, learning_steps, scheduled_days, elapsed_days, introduced_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(vocabulary_id) DO UPDATE SET
         state = excluded.state, stability = excluded.stability, difficulty = excluded.difficulty,
         due_at = excluded.due_at, last_review_at = excluded.last_review_at, reps = excluded.reps,
         lapses = excluded.lapses, learning_steps = excluded.learning_steps,
         scheduled_days = excluded.scheduled_days, elapsed_days = excluded.elapsed_days,
         updated_at = excluded.updated_at`,
      wordId,
      next.state,
      next.stability,
      next.difficulty,
      next.due.getTime(),
      now.getTime(),
      next.reps,
      next.lapses,
      next.learning_steps ?? 0,
      next.scheduled_days ?? 0,
      result.log?.elapsed_days ?? 0,
      before.introduced_at ?? now.getTime(),
      now.getTime(),
    );
    run(
      `INSERT INTO review_records(vocabulary_id, rating, mode, reviewed_at, duration_ms, state_before,
        state_after, stability_before, stability_after, difficulty_before, difficulty_after,
        scheduled_days, elapsed_days)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      wordId,
      rating,
      mode,
      now.getTime(),
      durationMs,
      before.state,
      next.state,
      before.stability,
      next.stability,
      before.difficulty,
      next.difficulty,
      next.scheduled_days ?? 0,
      result.log?.elapsed_days ?? 0,
    );
  });
  res.json({
    wordId,
    rating,
    dueAt: next.due.getTime(),
    label: result.label,
    state: next.state,
    stability: next.stability,
    difficulty: next.difficulty,
    scheduledDays: next.scheduled_days ?? 0,
  });
});

app.post("/api/study/session", (req, res) => {
  const body = req.body || {};
  run(
    "INSERT INTO study_sessions(kind, started_at, ended_at, total, correct, new_count, review_count, duration_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    String(body.kind || "study"),
    Number(body.startedAt) || Date.now(),
    Number(body.endedAt) || Date.now(),
    Number(body.total) || 0,
    Number(body.correct) || 0,
    Number(body.newCount) || 0,
    Number(body.reviewCount) || 0,
    Number(body.durationMs) || 0,
  );
  res.json({ ok: true });
});

/* --------------------------------------------------------------- dashboard */

app.get("/api/dashboard", (_req, res) => {
  const settings = getSettings();
  const plan = currentDailyPlan(settings);
  const targets = settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : ["N5"];
  const accuracy = get(
    `SELECT SUM(CASE WHEN rating >= 3 THEN 1 ELSE 0 END) AS correct, COUNT(*) AS total
       FROM review_records WHERE reviewed_at >= ?`,
    Date.now() - 30 * 86400000,
  );
  const totalWords = get("SELECT COUNT(*) AS n FROM vocabulary")?.n ?? 0;
  const totalLearned = get("SELECT COUNT(*) AS n FROM user_vocabulary")?.n ?? 0;
  const streak = streakInfo();
  const recent = [];
  for (let i = 6; i >= 0; i -= 1) {
    const start = startOfDay(Date.now() - i * 86400000);
    const end = start + 86400000;
    const row = get(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN rating >= 3 THEN 1 ELSE 0 END) AS correct
         FROM review_records WHERE reviewed_at >= ? AND reviewed_at < ?`,
      start,
      end,
    );
    recent.push({ date: dayKey(start), total: row?.total ?? 0, correct: row?.correct ?? 0 });
  }
  res.json({
    plan,
    targets,
    accuracy30: accuracy?.total ? Math.round((accuracy.correct / accuracy.total) * 100) : null,
    totalWords,
    totalLearned,
    streak: streak.streak,
    maxStreak: streak.maxStreak,
    activeDays: streak.activeDays,
    heatmap: heatmap(182),
    recent,
    levels: levelProgress(targets),
    dailySentence: dailySentence(settings),
    mediaReady: Boolean(resolveMediaRoot()),
  });
});

/* ------------------------------------------------------------------- stats */

app.get("/api/stats", (_req, res) => {
  const settings = getSettings();
  const targets = settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : ["N5"];
  const heat = heatmap(365);
  const streak = streakInfo();
  const totals = {
    reviews: get("SELECT COUNT(*) AS n FROM review_records")?.n ?? 0,
    newWords: get("SELECT COUNT(*) AS n FROM user_vocabulary")?.n ?? 0,
    studyMs: get("SELECT SUM(duration_ms) AS n FROM study_sessions")?.n ?? 0,
  };
  const accuracy = get(
    "SELECT SUM(CASE WHEN rating >= 3 THEN 1 ELSE 0 END) AS correct, COUNT(*) AS total FROM review_records",
  );
  const forecast = [];
  for (let i = 0; i < 7; i += 1) {
    const start = i === 0 ? startOfDay(Date.now()) : startOfDay(Date.now()) + i * 86400000;
    const end = start + 86400000;
    const due = get(
      "SELECT COUNT(*) AS n FROM user_vocabulary WHERE due_at >= ? AND due_at < ?",
      Math.max(start, i === 0 ? 0 : start),
      end,
    )?.n ?? 0;
    forecast.push({ date: dayKey(start), due: i === 0 ? get("SELECT COUNT(*) AS n FROM user_vocabulary WHERE due_at <= ?", Date.now())?.n ?? 0 : due });
  }
  const trend = [];
  for (let i = 13; i >= 0; i -= 1) {
    const start = startOfDay(Date.now() - i * 86400000);
    const end = start + 86400000;
    const row = get(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN rating >= 3 THEN 1 ELSE 0 END) AS correct FROM review_records WHERE reviewed_at >= ? AND reviewed_at < ?",
      start,
      end,
    );
    trend.push({ date: dayKey(start), total: row?.total ?? 0, correct: row?.correct ?? 0 });
  }
  const mastery = all("SELECT state, COUNT(*) AS n FROM user_vocabulary GROUP BY state").reduce(
    (acc, row) => ({ ...acc, [row.state]: row.n }),
    { 0: 0, 1: 0, 2: 0, 3: 0 },
  );
  const mistakes = all(
    `SELECT m.vocabulary_id AS id, COUNT(*) AS count, v.headword, v.kana, v.jlpt_level AS level, v.def_sc AS defSC
       FROM mistakes m JOIN vocabulary v ON v.id = m.vocabulary_id
      WHERE m.resolved_at IS NULL
      GROUP BY m.vocabulary_id ORDER BY count DESC, m.created_at DESC LIMIT 8`,
  );
  res.json({
    totals: {
      ...totals,
      accuracy: accuracy?.total ? Math.round((accuracy.correct / accuracy.total) * 100) : null,
      reviews30: accuracy?.total ?? 0,
    },
    streak: streak.streak,
    maxStreak: streak.maxStreak,
    activeDays: streak.activeDays,
    heatmap: heat,
    forecast,
    trend,
    mastery,
    levels: levelProgress(targets),
    mistakes,
  });
});

/* -------------------------------------------------------------------- quiz */

app.get("/api/quiz", (req, res) => {
  const settings = getSettings();
  const levels = levelsFrom(req.query.levels, settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : ["N5"]);
  const count = Math.min(30, Math.max(1, Number(req.query.count) || 10));
  const types = String(req.query.types || "jp2cn,cn2jp,listening,spelling,fill")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const { questions } = buildQuiz({ levels, count, types });
  res.json({ questions, meta: { levels, count: questions.length, types } });
});

app.post("/api/quiz/grade", (req, res) => {
  const id = String(req.body?.id || "");
  const answer = req.body?.answer;
  const result = gradeQuiz(id, answer);
  if (result.error) return res.status(400).json({ error: result.error });
  if (!result.correct && result.wordId) {
    run(
      "INSERT INTO mistakes(vocabulary_id, question_type, created_at) VALUES (?, ?, ?)",
      result.wordId,
      result.type,
      Date.now(),
    );
  }
  const word = result.wordId ? getWord(result.wordId) : null;
  res.json({
    ...result,
    word: word
      ? {
          id: word.id,
          headword: word.headword,
          kana: word.kana,
          defSC: word.defSC,
          audio: word.audio,
          level: word.level,
          sentences: word.sentences?.slice(0, 2) ?? [],
        }
      : null,
  });
});

/* ---------------------------------------------------------------------- ai */

app.get("/api/ai/status", (_req, res) => {
  const settings = getSettings();
  res.json({
    configured: aiConfigured(settings),
    model: settings["ai.model"],
    baseUrl: settings["ai.baseUrl"],
    hasKey: Boolean(settings["ai.apiKey"]),
  });
});

app.post("/api/ai/chat", async (req, res) => {
  const raw = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const messages = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!messages.length) return res.status(400).json({ error: "消息不能为空" });
  try {
    const settings = getSettings();
    const result = await chatCompletion({ settings, messages });
    run("INSERT INTO ai_messages(role, content, created_at) VALUES (?, ?, ?)", "user", messages[messages.length - 1].content, Date.now());
    run("INSERT INTO ai_messages(role, content, created_at) VALUES (?, ?, ?)", "assistant", result.content, Date.now());
    res.json(result);
  } catch (err) {
    res.status(err.code === "AI_NOT_CONFIGURED" ? 400 : 502).json({ error: err.message, code: err.code });
  }
});

app.get("/api/ai/history", (_req, res) => {
  res.json({ items: all("SELECT * FROM ai_messages ORDER BY id DESC LIMIT 50").reverse() });
});

app.delete("/api/ai/history", (_req, res) => {
  run("DELETE FROM ai_messages");
  res.json({ ok: true });
});

app.get("/api/ai/explain/:wordId", (req, res) => {
  const word = getWord(req.params.wordId);
  if (!word) return res.status(404).json({ error: "词条不存在" });
  res.json({ text: localExplanation(word), word });
});

/* ---------------------------------------------------------------- settings */

app.get("/api/settings", (_req, res) => {
  const settings = getSettings();
  res.json({
    settings: {
      ...settings,
      "ai.apiKey": settings["ai.apiKey"] ? "••••••" : "",
    },
    hasApiKey: Boolean(settings["ai.apiKey"]),
    media: { root: resolveMediaRoot(), defaultRoot: DEFAULT_MEDIA_ROOT },
  });
});

app.put("/api/settings", (req, res) => {
  const patch = req.body?.settings && typeof req.body.settings === "object" ? req.body.settings : req.body;
  if (!patch || typeof patch !== "object") return res.status(400).json({ error: "无效的设置" });
  const clean = { ...patch };
  if (clean["ai.apiKey"] === "••••••") delete clean["ai.apiKey"];
  if (typeof clean["study.dailyNew"] === "number") clean["study.dailyNew"] = Math.min(200, Math.max(1, clean["study.dailyNew"]));
  if (typeof clean["study.dailyReview"] === "number") clean["study.dailyReview"] = Math.min(500, Math.max(10, clean["study.dailyReview"]));
  if (Array.isArray(clean["study.targetLevels"])) {
    clean["study.targetLevels"] = clean["study.targetLevels"].filter((l) => /^N[1-5]$/.test(l));
    if (!clean["study.targetLevels"].length) clean["study.targetLevels"] = ["N5"];
  }
  setSettings(clean);
  res.json({ ok: true, settings: { ...getSettings(), "ai.apiKey": getSettings()["ai.apiKey"] ? "••••••" : "" } });
});

app.post("/api/settings/test-ai", async (_req, res) => {
  try {
    const settings = getSettings();
    const result = await chatCompletion({
      settings,
      messages: [{ role: "user", content: "请用一句中文确认你已连接成功，并说明你是哪款模型。" }],
    });
    res.json({ ok: true, content: result.content, model: result.model });
  } catch (err) {
    res.status(502).json({ ok: false, error: err.message, code: err.code });
  }
});

/* -------------------------------------------------------------------- data */

app.get("/api/export", (_req, res) => {
  const settings = getSettings();
  const { "ai.apiKey": _apiKey, ...safeSettings } = settings;
  res.setHeader("Content-Disposition", `attachment; filename="kotoba-backup-${dayKey(Date.now())}.json"`);
  res.json({
    app: APP,
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    userVocabulary: all("SELECT * FROM user_vocabulary"),
    reviewRecords: all("SELECT * FROM review_records"),
    studySessions: all("SELECT * FROM study_sessions"),
    favorites: all("SELECT * FROM favorites"),
    mistakes: all("SELECT * FROM mistakes"),
  });
});

app.post("/api/reset", (req, res) => {
  const scope = req.body?.scope === "all" ? "all" : "progress";
  transaction(() => {
    db.exec("DELETE FROM user_vocabulary; DELETE FROM review_records; DELETE FROM study_sessions; DELETE FROM mistakes;");
    if (scope === "all") db.exec("DELETE FROM favorites; DELETE FROM ai_messages; DELETE FROM settings;");
  });
  res.json({ ok: true, scope });
});

/* ------------------------------------------------------------------ media */

app.get("/api/media/status", (_req, res) => {
  const root = resolveMediaRoot();
  let files = 0;
  if (root) {
    try {
      files = fs.readdirSync(root).length;
    } catch {
      files = 0;
    }
  }
  res.json({ root, configured: Boolean(root), defaultRoot: DEFAULT_MEDIA_ROOT, files });
});

app.get("/media/:name", (req, res) => {
  const root = resolveMediaRoot();
  if (!root) return res.status(404).json({ error: "音频目录未配置" });
  let name = req.params.name;
  try {
    name = decodeURIComponent(name);
  } catch {
    /* keep as-is */
  }
  const safe = path.basename(name);
  const file = path.join(root, safe);
  if (!file.startsWith(root) || !fs.existsSync(file)) return res.status(404).end();
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.sendFile(file);
});

/* ------------------------------------------------------------------ static */

const dist = path.join(ROOT, "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: "1h" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api") || req.path.startsWith("/media")) return next();
    res.sendFile(path.join(dist, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  console.error("[server]", err);
  res.status(500).json({ error: "服务器内部错误", detail: String(err?.message || err) });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`[kotoba] http://${HOST}:${PORT}  (${APP.name} ${APP.version})`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
