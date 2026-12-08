// Where a saved note came from, and how to open that question again. Pure, so it also runs in Node checks.
import type { ReviewSource } from "../../api/jlptReview.api";
import type { Attempt, Exam, SectionId } from "../../types/exam";
import { itemsOf, type ExamItem } from "./session";

const SECTIONS: SectionId[] = ["vocab", "grammar", "reading", "listening"];

export interface QuestionRef {
  section: SectionId;
  group: number;
  number: number;
}

/** "reading:4:23" -> its parts, or null when the key is not one of ours. */
export function parseQuestionKey(key: string): QuestionRef | null {
  const m = /^([a-z]+):(\d+):(\d+)$/.exec(key);
  const section = m?.[1] as SectionId | undefined;
  return m && section && SECTIONS.includes(section)
    ? { section, group: Number(m[2]), number: Number(m[3]) }
    : null;
}

/** The question of an exam by its key; the exam itself is the only source of its content. */
export const findQuestion = (exam: Exam, key: string): ExamItem | undefined =>
  itemsOf(exam).find((i) => i.key === key);

/** The attempt to show beside a source question: the one the note was taken in, else the newest submitted one. */
export function pickAttempt(
  attempts: Attempt[],
  source: { examId: string; attemptId?: string | null },
): Attempt | undefined {
  const mine = attempts.filter((a) => a.examId === source.examId && a.submittedAt !== null);
  return (
    mine.find((a) => a.id === source.attemptId) ??
    [...mine].sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0))[0]
  );
}

/** Route and search for opening a question; works without any attempt. */
export const questionLink = (examId: string, questionKey: string) => ({
  to: "/app/japanese/exams/$examId/question" as const,
  params: { examId },
  search: { key: questionKey },
});

/** The reference a note keeps to its question. */
export const reviewSource = (exam: Exam, item: ExamItem, attemptId?: string): ReviewSource => ({
  examId: exam.id,
  questionKey: item.key,
  attemptId,
  section: item.section,
  level: exam.level,
  examYear: exam.year,
  examMonth: exam.month,
});
