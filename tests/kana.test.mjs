import test from "node:test";
import assert from "node:assert/strict";

import { toHiragana, toRomaji } from "../server/lib/kana.mjs";

test("片假名转平假名", () => {
  assert.equal(toHiragana("コーヒー"), "こーひー");
  assert.equal(toHiragana("カタカナ"), "かたかな");
});

test("常见假名转罗马音", () => {
  assert.equal(toRomaji("がっこう"), "gakkou");
  assert.equal(toRomaji("きょう"), "kyou");
  assert.equal(toRomaji("しゃしん"), "shashin");
  assert.equal(toRomaji("コーヒー"), "koohii");
});

test("非假名字符原样保留", () => {
  assert.equal(toRomaji("食べる"), "食beru");
  assert.equal(toRomaji("たべる"), "taberu");
});
