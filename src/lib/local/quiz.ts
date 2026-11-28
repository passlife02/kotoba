import type { Level, QuizQuestion, Segment } from "../types";
import { toHiragana, toRomaji } from "../kana";
import type { LocalWord } from "./data";

const TTL = 30 * 60 * 1000;
const TYPES = new Set(["jp2cn", "cn2jp", "listening", "spelling", "fill"]);

interface StoredAnswer {
  type: QuizQuestion["type"];
  answerKey: string;
  wordId: string;
  kana: string;
  createdAt: number;
}

const answers = new Map<string, StoredAnswer>();

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function cleanup() {
  const now = Date.now();
  for (const [id, entry] of answers) {
    if (now - entry.createdAt > TTL) answers.delete(id);
  }
}

function optionsFor(pool: LocalWord[], answer: LocalWord, field: "headword" | "defSC") {
  const seen = new Set([field === "headword" ? answer.headword : answer.defSC]);
  const candidates = shuffle(pool);
  const distractors: LocalWord[] = [];
  for (const candidate of candidates) {
    if (candidate.id === answer.id) continue;
    const label = field === "headword" ? candidate.headword : candidate.defSC;
    if (!label || seen.has(label)) continue;
    seen.add(label);
    distractors.push(candidate);
    if (distractors.length >= 3) break;
  }
  const entries = shuffle([answer, ...distractors]);
  return {
    options: entries.map((word, index) => ({
      key: String(index),
      label: field === "headword" ? word.headword : word.defSC,
      wordId: word.id,
    })),
    answerKey: String(entries.findIndex((entry) => entry.id === answer.id)),
  };
}

function blankSegments(segments: Segment[]): Segment[] {
  const out: Segment[] = [];
  let blanked = false;
  for (const segment of segments) {
    if (segment.hi && !blanked) {
      blanked = true;
      out.push({ t: "＿＿＿", blank: true });
      continue;
    }
    out.push(segment);
  }
  if (!blanked) {
    const index = out.findIndex((segment) => segment.t && segment.t.trim().length > 0);
    if (index >= 0) out[index] = { ...out[index], blank: true };
  }
  return out;
}

export function buildLocalQuiz(
  words: LocalWord[],
  params: { levels: Level[]; count: number; types: string[] },
): { questions: QuizQuestion[]; meta: { levels: Level[]; count: number } } {
  cleanup();
  const requested = [...new Set(params.types.filter((type) => TYPES.has(type)))] as QuizQuestion["type"][];
  if (!requested.length) requested.push("jp2cn");
  const levels = params.levels.length ? params.levels : (["N5", "N4", "N3", "N2", "N1"] as Level[]);
  const pool = words.filter((word) => levels.includes(word.level) && word.defSC);
  if (!pool.length) return { questions: [], meta: { levels, count: 0 } };
  const used = new Set<string>();
  const questions: QuizQuestion[] = [];
  let guard = 0;
  while (questions.length < params.count && guard < params.count * 10) {
    guard += 1;
    const type = requested[questions.length % requested.length];
    const answer = shuffle(pool).find((word) => !used.has(word.id));
    if (!answer) break;

    if (type === "fill") {
      const sentence = (answer.sentences || []).find((item) => item.type === "例");
      if (!sentence) {
        used.add(answer.id);
        continue;
      }
      const { options, answerKey } = optionsFor(pool, answer, "headword");
      const id = randomId();
      answers.set(id, { type, answerKey, wordId: answer.id, kana: answer.kana, createdAt: Date.now() });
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
      const id = randomId();
      answers.set(id, { type, answerKey: answer.kana, wordId: answer.id, kana: answer.kana, createdAt: Date.now() });
      used.add(answer.id);
      questions.push({
        id,
        type,
        wordId: answer.id,
        level: answer.level,
        prompt: { title: "写出这个单词的假名读音", text: answer.headword, audio: answer.audio },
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
    const id = randomId();
    answers.set(id, { type, answerKey, wordId: answer.id, kana: answer.kana, createdAt: Date.now() });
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
      meta: { pos: answer.pos },
    });
  }
  return { questions, meta: { levels, count: questions.length } };
}

function normalize(value: string): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[。、,.!?！？]/g, "");
}

export function gradeLocalQuiz(
  id: string,
  answer: string,
): { correct: boolean; type: QuizQuestion["type"]; wordId: string; answerKey: string; revealed?: string } | { error: string } {
  const entry = answers.get(id);
  if (!entry) return { error: "题目已过期，请重新开始一轮测验" };
  if (entry.type === "spelling") {
    const normalized = normalize(toHiragana(answer));
    const kana = normalize(toHiragana(entry.kana));
    const romaji = normalize(toRomaji(entry.kana));
    return {
      correct: Boolean(normalized) && (normalized === kana || normalized === romaji),
      type: entry.type,
      wordId: entry.wordId,
      answerKey: entry.kana,
      revealed: entry.kana,
    };
  }
  return {
    correct: String(answer) === String(entry.answerKey),
    type: entry.type,
    wordId: entry.wordId,
    answerKey: entry.answerKey,
  };
}
