import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chapters,
  parseFilter,
  compileFilter,
  describeFilter,
} from "../frontend/evolution.js";

test("Spaces bind more tightly than OR and the summary matches", () => {
  const tree = parseFilter("AI 例句 | 朗读");
  const match = tree.accept(compileFilter);
  assert.ok(match("ai 生成例句"));
  assert.ok(match("朗读"));
  assert.equal(match("只有例句"), false);
  assert.equal(tree.accept(describeFilter), "ai + 例句 或 朗读");
});

test("An empty query shows all chapters", () => {
  const match = parseFilter(" | ").accept(compileFilter);
  assert.equal(chapters.filter((c) => match(c.title)).length, chapters.length);
  assert.ok(chapters.some((c) => c.label === "词典"));
});
