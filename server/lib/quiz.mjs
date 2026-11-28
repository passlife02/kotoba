import crypto from "node:crypto";

import { all } from "../db.mjs";
import { toHiragana, toRomaji } from "./kana.mjs";

const store = new Map();
const TTL = 30 * 60 * 1000;

const TYPES = new Set(["jp2cn", "cn2jp", "listening", "spelling", "fill"]);

function shuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pick(pool, n, exclude) {
  return shuffle(pool.filter((w) => !exclude.has(w.id))).slice(0, n);
}

function cleanup() {
  const now = Date.now();
  for (const [id, value] of store) {
    if (now - value.createdAt > TTL) store.delete(id);
  }
}

function mapPoolRow(row) {
  return {
    id: row.id,
    headword: row.headword,
    kana: row.kana,
    romaji: row.romaji,
    defSC: row.def_sc,
    level: row.jlpt_level,
    pos: row.pos,
    audio: row.audio,
    segments: safeJson(row.segments, []),
  };
}

function safeJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function getPool(levels) {
  const lv = levels && levels.length ? levels : ["N5", "N4", "N3", "N2", "N1"];
  const placeholders = lv.map(() => "?").join(",");
  return all(
    `SELECT v.* FROM vocabulary v WHERE v.jlpt_level IN (${placeholders}) ORDER BY RANDOM() LIMIT 400`,
    ...lv,
  ).map(mapPoolRow);
}

function sentenceFor(wordId) {
  const rows = all("SELECT * FROM sentences WHERE vocabulary_id = ? ORDER BY seq", wordId);
  return rows
    .map((s) => ({
      id: s.id,
      type: s.type,
      kanji: s.kanji,
      segments: safeJson(s.segments, []),
      defSC: s.def_sc,
      audio: s.audio,
    }))
    .filter((s) => s.type === "例");
}

function optionsFor(pool, answer, field, count = 4) {
  const seen = new Set([field === "headword" ? answer.headword : answer.defSC]);
  const candidates = [...pool];
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const distractors = [];
  for (const candidate of candidates) {
    if (candidate.id === answer.id) continue;
    const label = field === "headword" ? candidate.headword : candidate.defSC;
    if (!label || seen.has(label)) continue;
    seen.add(label);
    distractors.push(candidate);
    if (distractors.length >= count - 1) break;
  }
  const all = shuffle([answer, ...distractors]);
  return {
    options: all.map((w, index) => ({
      key: String(index),
      label: field === "headword" ? w.headword : w.defSC,
      wordId: w.id,
    })),
    answerKey: String(all.findIndex((w) => w.id === answer.id)),
  };
}

function blankSegments(segments) {
  const out = [];
  let blanked = false;
  for (const seg of segments) {
    if (seg.hi && !blanked) {
      blanked = true;
      out.push({ t: "＿＿＿", blank: true });
      continue;
    }
    out.push(seg);
  }
  if (!blanked) {
    const idx = out.findIndex((s) => s.t && s.t.trim().length > 0);
    if (idx >= 0) out[idx] = { ...out[idx], blank: true };
  }
  return out;
}

export function buildQuiz({ levels, count = 10, types = ["jp2cn", "cn2jp", "listening", "spelling", "fill"] }) {
  cleanup();
  const requested = [...new Set(types.filter((t) => TYPES.has(t)))];
  if (!requested.length) requested.push("jp2cn");
  const pool = getPool(levels);
  const usable = pool.filter((w) => w.headword && w.defSC);
  if (!usable.length) return { questions: [] };

  const questions = [];
  const used = new Set();
  let guard = 0;
  while (questions.length < count && guard < count * 8) {
    guard += 1;
    const type = requested[questions.length % requested.length];
    let answer = usable.find((w) => !used.has(w.id));
    if (!answer) break;

    if (type === "spelling" && !(answer.kana || answer.headword)) {
      used.add(answer.id);
      continue;
    }
    if (type === "fill") {
      const examples = sentenceFor(answer.id);
      if (!examples.length) {
        used.add(answer.id);
        continue;
      }
      const sentence = examples[0];
      const { options, answerKey } = optionsFor(pool, answer, "headword");
      const id = crypto.randomUUID();
      store.set(id, { type, answerKey, wordId: answer.id, createdAt: Date.now(), kana: answer.kana, headword: answer.headword });
      used.add(answer.id);
      questions.push({
        id,
        type,
        wordId: answer.id,
        level: answer.level,
        prompt: {
          title: "补全例句中的空格",
          segments: blankSegments(sentence.segments),
          defSC: sentence.defSC,
        },
        options,
        meta: { kana: answer.kana },
      });
      continue;
    }

    if (type === "spelling") {
      const id = crypto.randomUUID();
      store.set(id, { type, answerKey: answer.kana, wordId: answer.id, createdAt: Date.now(), kana: answer.kana, headword: answer.headword });
      used.add(answer.id);
      questions.push({
        id,
        type,
        wordId: answer.id,
        level: answer.level,
        prompt: {
          title: "写出这个单词的假名读音",
          text: answer.headword,
          audio: answer.audio,
        },
        options: [],
        meta: { pos: answer.pos },
      });
      continue;
    }

    if (type === "listening" && !answer.audio) {
      used.add(answer.id);
      continue;
    }

    const isJp2Cn = type === "jp2cn" || type === "listening";
    const { options, answerKey } = optionsFor(pool, answer, isJp2Cn ? "defSC" : "headword");
    const id = crypto.randomUUID();
    store.set(id, { type, answerKey, wordId: answer.id, createdAt: Date.now(), kana: answer.kana, headword: answer.headword });
    used.add(answer.id);
    questions.push({
      id,
      type,
      wordId: answer.id,
      level: answer.level,
      prompt:
        type === "listening"
          ? { title: "听发音，选出正确的词义", audio: answer.audio, hidden: true }
          : type === "jp2cn"
            ? { title: "这个单词是什么意思？", text: answer.headword, kana: answer.kana, audio: answer.audio }
            : { title: "选出对应的日语单词", text: answer.defSC },
      options,
      meta: {
        pos: answer.pos,
        ...(type === "cn2jp" ? { kana: answer.kana } : {}),
      },
    });
  }

  return { questions };
}

function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[。、,.!?！？]/g, "");
}

export function gradeQuiz(id, answer) {
  const entry = store.get(id);
  if (!entry) return { error: "题目已过期，请重新开始一轮测验" };
  const type = entry.type;
  let correct = false;
  if (type === "spelling") {
    const normalized = normalize(toHiragana(answer));
    const kana = normalize(toHiragana(entry.kana || ""));
    const romaji = normalize(toRomaji(entry.kana || ""));
    correct = Boolean(normalized) && (normalized === kana || normalized === romaji);
  } else {
    correct = String(answer) === String(entry.answerKey);
  }
  return {
    correct,
    type,
    wordId: entry.wordId,
    answerKey: entry.answerKey,
    revealed: type === "spelling" ? entry.kana : undefined,
  };
}

export function takeQuestion(id) {
  return store.get(id);
}
