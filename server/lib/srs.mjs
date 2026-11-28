import { fsrs, generatorParameters, createEmptyCard } from "ts-fsrs";

const params = generatorParameters({
  enable_fuzz: false,
  enable_short_term: true,
  learning_steps: ["1m", "5m", "10m"],
  relearning_steps: ["10m"],
  maximum_interval: 3650,
  request_retention: 0.9,
});

export const scheduler = fsrs(params);

export const RATING = { AGAIN: 1, HARD: 2, GOOD: 3, EASY: 4 };
export const RATING_LABELS = { 1: "忘记了", 2: "有点难", 3: "记住了", 4: "太简单" };

export function emptyCard(now = new Date()) {
  return createEmptyCard(now);
}

export function rowToCard(row, now = new Date()) {
  if (!row) return emptyCard(now);
  return {
    due: new Date(row.due_at),
    stability: row.stability ?? 0,
    difficulty: row.difficulty ?? 0,
    scheduled_days: row.scheduled_days ?? 0,
    reps: row.reps ?? 0,
    lapses: row.lapses ?? 0,
    learning_steps: row.learning_steps ?? 0,
    state: row.state ?? 0,
    last_review: row.last_review_at ? new Date(row.last_review_at) : undefined,
  };
}

function intervalLabel(due, now) {
  const diff = new Date(due).getTime() - now.getTime();
  const min = Math.round(diff / 60000);
  if (min <= 1) return "1 分钟";
  if (min < 60) return `${min} 分钟`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} 小时`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} 天`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} 个月`;
  return `${Math.round(days / 365)} 年`;
}

/** All four rating outcomes for the current card, used to label the buttons. */
export function previewCard(card, now = new Date()) {
  const log = scheduler.repeat(card, now);
  const out = {};
  for (const rating of [1, 2, 3, 4]) {
    const entry = log[rating];
    out[rating] = {
      due: entry.card.due.toISOString(),
      dueAt: entry.card.due.getTime(),
      scheduledDays: entry.card.scheduled_days,
      state: entry.card.state,
      label: intervalLabel(entry.card.due, now),
    };
  }
  return out;
}

export function gradeCard(card, rating, now = new Date()) {
  const log = scheduler.repeat(card, now);
  const entry = log[rating];
  if (!entry) throw new Error(`invalid rating: ${rating}`);
  return {
    card: entry.card,
    log: entry.log,
    dueAt: entry.card.due.getTime(),
    label: intervalLabel(entry.card.due, now),
  };
}

export function dueLabel(dueAt, now = Date.now()) {
  return intervalLabel(new Date(dueAt), new Date(now));
}
