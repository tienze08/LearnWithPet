// Checks for the JLPT Exam Center. Run: npx tsx tools/examCheck.ts
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import type { Exam } from "../src/types/exam";
import { MOCK_EXAMS } from "../src/data/japanese/exams/mock";
import {
  formatClock,
  fullScope,
  itemsOf,
  minutesFor,
  remainingMs,
  score,
} from "../src/lib/exam/session";

const exam = MOCK_EXAMS.find((e) => e.id === "n3-2024-07")!;
const items = itemsOf(exam);
assert.equal(items.length, 102);
for (const e of MOCK_EXAMS) {
  const keys = itemsOf(e).map((i) => i.key);
  assert.equal(new Set(keys).size, keys.length, `duplicate question keys in ${e.id}`);
  for (const { question: q } of itemsOf(e))
    assert.ok(q.answer! >= 0 && q.answer! < q.choices.length);
}

// Local numbers repeat across 問題, keys do not.
assert.deepEqual(
  items.filter((i) => i.question.number === 1 && i.section === "vocab").map((i) => i.key),
  ["vocab:1:1", "vocab:2:1", "vocab:3:1", "vocab:4:1", "vocab:5:1"],
);
const part = [{ section: "vocab" as const, groups: [2] }];
assert.equal(itemsOf(exam, part).length, 6);
assert.equal(minutesFor(exam, part), Math.ceil((30 * 6) / 35));
assert.equal(minutesFor(exam, fullScope(exam)), 140);
assert.equal(itemsOf(exam, []).length, 0);

const three = items.slice(0, 3);
const answers = {
  [three[0].key]: three[0].question.answer!,
  [three[1].key]: (three[1].question.answer! + 1) % 4,
};
assert.deepEqual(score(three, answers), {
  total: 3,
  correct: 1,
  wrong: 1,
  unanswered: 1,
  ungraded: 0,
  accuracy: 33.3,
});
const noKey = [{ ...three[0], question: { ...three[0].question, answer: undefined } }, three[1]];
assert.equal(score(noKey, answers).ungraded, 1);
assert.equal(score(noKey, answers).accuracy, 0);
assert.equal(score([], {}).accuracy, 0);

const clock = { durationMs: 60_000, elapsedMs: 10_000, resumedAt: 1_000 };
assert.equal(remainingMs(clock, 21_000), 30_000);
assert.equal(remainingMs({ ...clock, resumedAt: null }, 999_999), 50_000);
assert.equal(remainingMs(clock, 999_999), 0);
assert.equal(formatClock(3_661_000), "01:01:01");
assert.equal(formatClock(0), "00:00:00");

// Imported papers (local only, not in git): the structure and key must match what was read from the PDF.
const paper = new URL("../public/exams/n3-2024-07/exam.json", import.meta.url);
if (existsSync(paper)) {
  const real = JSON.parse(readFileSync(paper, "utf8")) as Exam;
  const all = itemsOf(real);
  assert.equal(all.length, 101);
  assert.equal(new Set(all.map((i) => i.key)).size, 101);
  for (const { question: q } of all) {
    assert.ok(q.answer! >= 0 && q.answer! < q.choices.length);
    for (const image of q.images ?? [])
      assert.ok(existsSync(new URL(`../public${image.src}`, import.meta.url)), image.src);
  }
  const perSection = real.sections.map(
    (s) => itemsOf(real, [{ section: s.id, groups: s.groups.map((g) => g.number) }]).length,
  );
  assert.deepEqual(perSection, [35, 22, 16, 28]);
}

console.log("examCheck: ok");
