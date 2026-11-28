#!/usr/bin/env node
/**
 * Rebuild content tables from data/jlpt.json.
 *
 *   node server/seed.mjs --force
 *
 * --force drops vocabulary/sentences and all user progress, then re-imports.
 * Without --force it only seeds when the vocabulary table is empty.
 */
import { seedIfEmpty } from "./db.mjs";

const force = process.argv.includes("--force");

try {
  const result = seedIfEmpty({ force, log: (line) => console.log(line) });
  if (!result.seeded) {
    console.log(`[seed] 已存在 ${result.words} 个词条，未做改动。需要重建请加 --force。`);
  } else {
    console.log(`[seed] 完成：${result.words} 个词条。`);
  }
  process.exit(0);
} catch (error) {
  console.error("[seed] 失败：", error instanceof Error ? error.message : error);
  process.exit(1);
}
