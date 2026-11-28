import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { DB_PATH, SEED_JSON } from "./config.mjs";
import { toRomaji } from "./lib/kana.mjs";

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
`);

export function get(sql, ...params) {
  return db.prepare(sql).get(...params);
}
export function all(sql, ...params) {
  return db.prepare(sql).all(...params);
}
export function run(sql, ...params) {
  return db.prepare(sql).run(...params);
}
export function transaction(fn) {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

db.exec(`
CREATE TABLE IF NOT EXISTS languages (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  native_name TEXT NOT NULL,
  script_direction TEXT NOT NULL DEFAULT 'ltr'
);

CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  language_id TEXT NOT NULL REFERENCES languages(id),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  level_label TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  description TEXT,
  config_json TEXT
);

CREATE TABLE IF NOT EXISTS content_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_url TEXT,
  license_name TEXT,
  license_url TEXT,
  attribution TEXT,
  commercial_use_allowed INTEGER NOT NULL DEFAULT 0,
  redistribution_allowed INTEGER NOT NULL DEFAULT 1,
  verification_status TEXT
);

CREATE TABLE IF NOT EXISTS vocabulary (
  id TEXT PRIMARY KEY,
  language_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  headword TEXT NOT NULL,
  kana TEXT,
  romaji TEXT,
  pitch TEXT,
  pos TEXT,
  pos_labels TEXT,
  def_sc TEXT,
  def_tc TEXT,
  plus TEXT,
  segments TEXT,
  plus_segments TEXT,
  audio TEXT,
  frequency_class TEXT,
  jlpt_level TEXT,
  sort_order INTEGER,
  deck_idx INTEGER,
  tags TEXT,
  metadata TEXT,
  source_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_vocab_exam ON vocabulary(exam_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_vocab_level ON vocabulary(jlpt_level);
CREATE INDEX IF NOT EXISTS idx_vocab_headword ON vocabulary(headword);
CREATE INDEX IF NOT EXISTS idx_vocab_kana ON vocabulary(kana);
CREATE INDEX IF NOT EXISTS idx_vocab_freq ON vocabulary(frequency_class);
CREATE INDEX IF NOT EXISTS idx_vocab_sort ON vocabulary(sort_order);

CREATE TABLE IF NOT EXISTS sentences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vocabulary_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  type TEXT NOT NULL,
  kanji TEXT NOT NULL,
  segments TEXT,
  def_sc TEXT,
  def_tc TEXT,
  audio TEXT
);
CREATE INDEX IF NOT EXISTS idx_sent_vocab ON sentences(vocabulary_id, seq);

CREATE TABLE IF NOT EXISTS user_vocabulary (
  vocabulary_id TEXT PRIMARY KEY,
  state INTEGER NOT NULL DEFAULT 0,
  stability REAL NOT NULL DEFAULT 0,
  difficulty REAL NOT NULL DEFAULT 0,
  due_at INTEGER NOT NULL,
  last_review_at INTEGER,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  learning_steps INTEGER NOT NULL DEFAULT 0,
  scheduled_days INTEGER NOT NULL DEFAULT 0,
  elapsed_days INTEGER NOT NULL DEFAULT 0,
  introduced_at INTEGER,
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_uv_due ON user_vocabulary(due_at);
CREATE INDEX IF NOT EXISTS idx_uv_state ON user_vocabulary(state);

CREATE TABLE IF NOT EXISTS review_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vocabulary_id TEXT NOT NULL,
  rating INTEGER NOT NULL,
  mode TEXT,
  reviewed_at INTEGER NOT NULL,
  duration_ms INTEGER,
  state_before INTEGER,
  state_after INTEGER,
  stability_before REAL,
  stability_after REAL,
  difficulty_before REAL,
  difficulty_after REAL,
  scheduled_days INTEGER,
  elapsed_days INTEGER
);
CREATE INDEX IF NOT EXISTS idx_review_at ON review_records(reviewed_at);
CREATE INDEX IF NOT EXISTS idx_review_vocab ON review_records(vocabulary_id);

CREATE TABLE IF NOT EXISTS study_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  started_at INTEGER,
  ended_at INTEGER,
  total INTEGER NOT NULL DEFAULT 0,
  correct INTEGER NOT NULL DEFAULT 0,
  new_count INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mistakes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vocabulary_id TEXT NOT NULL,
  question_type TEXT,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_mistakes_vocab ON mistakes(vocabulary_id);

CREATE TABLE IF NOT EXISTS favorites (
  vocabulary_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`);

export const DEFAULT_SETTINGS = {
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

export function getSettings() {
  const stored = {};
  for (const row of all("SELECT key, value FROM settings")) {
    try {
      stored[row.key] = JSON.parse(row.value);
    } catch {
      stored[row.key] = row.value;
    }
  }
  return { ...DEFAULT_SETTINGS, ...stored };
}

export function setSetting(key, value) {
  run(
    "INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    key,
    JSON.stringify(value),
  );
}

export function setSettings(patch) {
  transaction(() => {
    for (const [key, value] of Object.entries(patch)) {
      if (!(key in DEFAULT_SETTINGS)) continue;
      setSetting(key, value);
    }
  });
}

export function aiConfigured(settings = getSettings()) {
  return Boolean(settings["ai.enabled"] && settings["ai.apiKey"] && settings["ai.baseUrl"] && settings["ai.model"]);
}

export function seedIfEmpty({ force = false, log = console.log } = {}) {
  const existing = get("SELECT COUNT(*) AS n FROM vocabulary")?.n ?? 0;
  if (existing > 0 && !force) return { seeded: false, words: existing };
  if (!fs.existsSync(SEED_JSON)) {
    throw new Error(`找不到词库文件：${SEED_JSON}，请先运行 tools/build_dataset.py`);
  }
  log(`[seed] 读取 ${SEED_JSON} …`);
  const words = JSON.parse(fs.readFileSync(SEED_JSON, "utf8"));
  const started = Date.now();

  transaction(() => {
    if (force) {
      db.exec("DELETE FROM sentences; DELETE FROM vocabulary; DELETE FROM exams; DELETE FROM languages;");
      db.exec("DELETE FROM user_vocabulary; DELETE FROM review_records; DELETE FROM study_sessions; DELETE FROM mistakes; DELETE FROM favorites;");
    }

    run(
      "INSERT OR IGNORE INTO languages(id, code, name, native_name, script_direction) VALUES (?, ?, ?, ?, ?)",
      "ja", "ja", "日语", "日本語", "ltr",
    );
    const EXAM_ORDER = ["N5", "N4", "N3", "N2", "N1"];
    EXAM_ORDER.forEach((level, index) => {
      run(
        "INSERT OR IGNORE INTO exams(id, language_id, code, name, level_label, sort_order, description, config_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        `jlpt-${level.toLowerCase()}`,
        "ja",
        `JLPT_${level}`,
        `JLPT ${level}`,
        level,
        index + 1,
        level === "N5" ? "入门：假名、基础词汇与日常表达" : level === "N1" ? "高级：抽象表达与新闻论说" : "进阶词汇与表达",
        JSON.stringify({ words: 0 }),
      );
    });
    run(
      "INSERT OR IGNORE INTO content_sources(id, name, source_url, license_name, license_url, attribution, commercial_use_allowed, redistribution_allowed, verification_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      "eggrolls-jlpt10k",
      "egg rolls · JLPT N1-N5 一万词 v3.5",
      "https://github.com/5mdld/anki-jlpt-decks",
      "CC BY-NC 4.0",
      "https://creativecommons.org/licenses/by-nc/4.0/",
      "词条、例句、释义与音频来自 egg rolls 的 Anki 牌组（CC BY-NC 4.0），本项目仅作个人非商业学习使用。",
      0,
      1,
      "verified",
    );

    const insertWord = db.prepare(`
      INSERT INTO vocabulary(id, language_id, exam_id, headword, kana, romaji, pitch, pos, pos_labels,
        def_sc, def_tc, plus, segments, plus_segments, audio, frequency_class, jlpt_level,
        sort_order, deck_idx, tags, metadata, source_id)
      VALUES (?, 'ja', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'eggrolls-jlpt10k')
    `);
    const insertSentence = db.prepare(`
      INSERT INTO sentences(vocabulary_id, seq, type, kanji, segments, def_sc, def_tc, audio)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let order = 0;
    let sentenceCount = 0;
    for (const w of words) {
      const examId = `jlpt-${String(w.level || "N5").toLowerCase()}`;
      const romaji = toRomaji(w.kana || w.word);
      insertWord.run(
        w.id,
        examId,
        w.word,
        w.kana || "",
        romaji,
        w.pitch || "",
        w.pos || "",
        JSON.stringify(w.posLabels || []),
        w.defSC || "",
        w.defTC || "",
        w.plus || "",
        JSON.stringify(w.segments || []),
        JSON.stringify(w.plusSegments || []),
        w.audio || null,
        w.freqClass || null,
        w.level || "N5",
        order,
        w.idx ?? order,
        JSON.stringify(w.tags || []),
        JSON.stringify({ sortKey: w.sortKey ?? null, level: w.level }),
      );
      order += 1;
      (w.sentences || []).forEach((s, i) => {
        insertSentence.run(
          w.id,
          i + 1,
          s.type || "例",
          s.kanji,
          JSON.stringify(s.segments || []),
          s.defSC || "",
          s.defTC || "",
          s.audio || null,
        );
        sentenceCount += 1;
      });
    }
    const counts = all("SELECT jlpt_level AS level, COUNT(*) AS n FROM vocabulary GROUP BY jlpt_level");
    for (const row of counts) {
      run("UPDATE exams SET config_json = ? WHERE level_label = ?", JSON.stringify({ words: row.n }), row.level);
    }
    log(`[seed] 完成：${words.length} 词 / ${sentenceCount} 例句，用时 ${Date.now() - started}ms`);
  });

  return { seeded: true, words: words.length };
}

/** Media root resolution: settings > env > default. */
export function mediaRoot(settings = getSettings()) {
  const configured = settings["media.root"];
  return configured && fs.existsSync(configured) ? configured : "";
}
