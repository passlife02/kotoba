import test from "node:test";
import assert from "node:assert/strict";

import { emptyCard, gradeCard, previewCard, rowToCard } from "../server/lib/srs.mjs";

const NOW = new Date("2026-11-28T08:00:00.000Z");

test("新卡评分后进入学习状态并安排下一次复习", () => {
  const card = emptyCard(NOW);
  assert.equal(card.state, 0);
  assert.equal(card.reps, 0);
  const result = gradeCard(card, 3, NOW);
  assert.ok(result.card.due.getTime() > NOW.getTime());
  assert.ok(result.card.stability > 0);
  assert.ok(result.card.difficulty >= 1);
  assert.ok(result.card.reps > 0);
  assert.ok(result.label.length > 0);
});

test("忘记时比记住更早到期且稳定度更低", () => {
  const card = emptyCard(NOW);
  const again = gradeCard(card, 1, NOW).card;
  const good = gradeCard(card, 3, NOW).card;
  assert.ok(again.due.getTime() < good.due.getTime());
  assert.ok(again.stability <= good.stability);
});

test("四档评分都返回可读的间隔文案", () => {
  const card = emptyCard(NOW);
  const preview = previewCard(card, NOW);
  for (const rating of [1, 2, 3, 4]) {
    assert.ok(preview[rating].label.length > 0);
    assert.ok(preview[rating].dueAt >= NOW.getTime());
  }
  assert.ok(preview[4].scheduledDays >= preview[1].scheduledDays);
});

test("可以从数据库行还原卡片并继续调度", () => {
  const first = gradeCard(emptyCard(NOW), 3, NOW).card;
  const row = {
    due_at: first.due.getTime(),
    stability: first.stability,
    difficulty: first.difficulty,
    scheduled_days: first.scheduled_days,
    reps: first.reps,
    lapses: first.lapses,
    learning_steps: first.learning_steps,
    state: first.state,
    last_review_at: NOW.getTime(),
  };
  const restored = rowToCard(row, NOW);
  assert.equal(restored.state, first.state);
  assert.equal(restored.reps, first.reps);
  const later = new Date(NOW.getTime() + 60 * 60 * 1000);
  const next = gradeCard(restored, 3, later).card;
  assert.ok(next.due.getTime() > first.due.getTime());
});
