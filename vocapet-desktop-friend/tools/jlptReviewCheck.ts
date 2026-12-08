// Checks for the JLPT review notes: source navigation, suggestions and the notebook query.
// Saving, editing, deleting, duplicates, filters, errors and per-user access run in the backend's JlptReviewFlowTest.
// Run: npx tsx tools/jlptReviewCheck.ts
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import type { Attempt, Exam } from "../src/types/exam";
import { MOCK_EXAMS } from "../src/data/japanese/exams/mock";
import { averageConfidence } from "../src/lib/exam/localOcr";
import type { PageWord } from "../src/api/jlptReview.api";
import {
  entries,
  lineStyle,
  pieces,
  sentenceOf,
  textWeight,
  unpad,
} from "../src/lib/exam/pageText";
import { notebookQuery } from "../src/lib/exam/notebook";
import { findQuestion, parseQuestionKey, pickAttempt, questionLink } from "../src/lib/exam/source";
import { exactMatch, hanVietOf } from "../src/lib/exam/wordLookup";

// A question key is parsed into section, group and number; anything else is refused.
assert.deepEqual(parseQuestionKey("reading:4:23"), { section: "reading", group: 4, number: 23 });
for (const bad of ["", "reading:4", "reading:4:x", "essay:1:1", "vocab:1:1:1", "VOCAB:1:1"])
  assert.equal(parseQuestionKey(bad), null, bad);

// The source question is found from the exam alone: no attempt is needed.
const exam = MOCK_EXAMS.find((e) => e.id === "n3-2024-07")!;
const item = findQuestion(exam, "reading:4:1")!;
assert.equal(item.section, "reading");
assert.equal(item.group.number, 4);
assert.equal(item.question.number, 1);
assert.equal(findQuestion(exam, "reading:99:1"), undefined);
assert.equal(findQuestion({ ...exam, sections: [] } as Exam, "reading:4:1"), undefined);
const real = JSON.parse(
  readFileSync(new URL("../public/exams/n3-2024-07/exam.json", import.meta.url), "utf8"),
) as Exam;
assert.ok(findQuestion(real, "vocab:1:1"));

const attempt = (id: string, over: Partial<Attempt> = {}): Attempt => ({
  id,
  examId: "n3-2024-07",
  owner: 1,
  mode: "mock",
  scope: [],
  answers: {},
  flags: [],
  current: 0,
  revealed: [],
  durationMs: 0,
  elapsedMs: 0,
  resumedAt: null,
  startedAt: 0,
  submittedAt: 10,
  ...over,
});
const src = { examId: "n3-2024-07", attemptId: "b" };
// The attempt of the note wins; otherwise the newest submitted attempt of that exam; unfinished or other exams never.
assert.equal(pickAttempt([attempt("a", { submittedAt: 99 }), attempt("b")], src)?.id, "b");
assert.equal(
  pickAttempt([attempt("a", { submittedAt: 5 }), attempt("c", { submittedAt: 50 })], src)?.id,
  "c",
);
assert.equal(pickAttempt([attempt("a", { submittedAt: null })], src), undefined);
assert.equal(pickAttempt([attempt("a", { examId: "other" })], src), undefined);
assert.equal(pickAttempt([], { examId: "n3-2024-07" }), undefined);

assert.deepEqual(questionLink("n3-2024-07", "reading:4:23"), {
  to: "/app/japanese/exams/$examId/question",
  params: { examId: "n3-2024-07" },
  search: { key: "reading:4:23" },
});

// Hán Việt comes only from the imported dataset; a word with no kanji, or any unknown kanji, gets none.
assert.equal(hanVietOf("学生"), "Học Sinh");
assert.equal(hanVietOf("ひらがな"), "");
assert.equal(hanVietOf(""), "");
assert.equal(hanVietOf("学𠀀"), "");
const words = [
  { expression: "学生", kana: "がくせい" },
  { expression: null, kana: "ええと" },
];
assert.equal(exactMatch("学生", words)?.kana, "がくせい");
assert.equal(exactMatch("ええと", words)?.kana, "ええと");
assert.equal(exactMatch("学", words), undefined);

// The reader's boxes are 0-1000 on a square canvas with the image at the top left: unpad turns them into fractions
// of the image itself, whatever its shape.
const near = (a: number, b: number, why: string) =>
  assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} vs ${b}`);
{
  const wide = unpad({ ymin: 34, xmin: 33, ymax: 69, xmax: 705 }, { width: 1048, height: 656 })!;
  near(wide.left, 0.033, "wide left");
  near(wide.top, (0.034 * 1048) / 656, "wide top"); // the same pixel row as before the page was padded
  near(wide.height, (0.035 * 1048) / 656, "wide height");
  const tall = unpad(
    { ymin: 100, xmin: 100, ymax: 200, xmax: 500 },
    { width: 1112, height: 1300 },
  )!;
  near(tall.left, (0.1 * 1300) / 1112, "tall left");
  near(tall.top, 0.1, "tall top");
  // Beyond the image is cut off; nothing on the image at all gives nothing.
  near(
    unpad({ ymin: 0, xmin: 0, ymax: 1000, xmax: 1000 }, { width: 1048, height: 656 })!.height,
    1,
    "clamped",
  );
  assert.equal(
    unpad({ ymin: 900, xmin: 0, ymax: 950, xmax: 500 }, { width: 1048, height: 82 }),
    null,
  );
}
// Latin letters and digits take half a character: 12日 is two characters wide.
assert.equal(textWeight("12日"), 2);
assert.equal(textWeight("あいう"), 3);
assert.equal(
  lineStyle({ left: 0.1, top: 0.2, width: 0.5, height: 0.05 }, "あ".repeat(10), {
    width: 1000,
    height: 500,
  }).fontSize,
  "5cqw", // 50cqw of width over 10 characters
);
// A closing mark inks only half its cell: 10 cells ending in 。 are 9.5 characters of ink.
const ended = lineStyle({ left: 0.1, top: 0.2, width: 0.5, height: 0.05 }, "あ".repeat(9) + "。", {
  width: 1000,
  height: 500,
});
near(parseFloat(ended.fontSize), 50 / 9.5, "em with a closing mark");
near(parseFloat(ended.width), 50 + 0.5 * (50 / 9.5), "box widened by the blank half");

// A line is cut at its words, in order, and reads as the text; words that do not describe the text are refused.
const word = (surface: string, start: number, content = true): PageWord => ({
  surface,
  start,
  end: start + surface.length,
  base: surface,
  reading: null,
  content,
  status: "UNSAVED",
  card: null,
  candidates: [],
  suggestion: null,
  note: null,
});
const line = "会議は延期。次です";
const ws = [word("会議", 0), word("は", 2, false), word("延期", 3)];
assert.deepEqual(pieces(line, ws), [
  { text: "会議", word: 0 },
  { text: "は", word: 1 },
  { text: "延期", word: 2 },
  { text: "。次です", word: -1 },
]);
assert.equal(pieces(line, [word("会議", 1)]), null);
assert.equal(pieces("別の行", ws), null);
assert.equal(pieces(line, undefined), null);
assert.equal(sentenceOf("今日は雨。明日は晴れ。", word("明日", 5)), "明日は晴れ。");
// One entry per word however often it is read; particles and endings are not vocabulary.
assert.deepEqual(
  entries([line, "延期"], [ws, [word("延期", 0)]]).map((e) => e.key),
  ["会議", "延期"],
);

// Only set filters reach the server, encoded.
assert.equal(notebookQuery({}), "");
assert.equal(
  notebookQuery({ level: "N3", examId: undefined, section: "", q: "こと に" }),
  "level=N3&q=%E3%81%93%E3%81%A8+%E3%81%AB",
);

// Local reading: the page average ignores lines without a score (AI lines, corrected lines).
const ocr = { reading: null, box: { ymin: 0, xmin: 0, ymax: 1, xmax: 1 } };
assert.equal(averageConfidence([]), 100);
assert.equal(
  averageConfidence([
    { ...ocr, text: "a", confidence: 60 },
    { ...ocr, text: "b", confidence: 80 },
    { ...ocr, text: "c" },
  ]),
  70,
);

console.log("jlptReviewCheck: ok");
