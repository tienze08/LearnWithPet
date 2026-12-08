// One exam attempt: question order, timing and raw scoring. Pure, so it also runs in Node checks.
import type {
  Attempt,
  Exam,
  ExamQuestion,
  QuestionGroup,
  ScopePart,
  SectionId,
} from "../../types/exam";

export const questionKey = (section: SectionId, group: number, number: number) =>
  `${section}:${group}:${number}`;
export const groupKey = (section: SectionId, group: number) => `${section}:${group}`;

export interface ExamItem {
  key: string;
  section: SectionId;
  group: QuestionGroup;
  question: ExamQuestion;
}

export const fullScope = (exam: Exam): ScopePart[] =>
  exam.sections.map((s) => ({ section: s.id, groups: s.groups.map((g) => g.number) }));

/** The questions of a scope, in exam order. */
export const itemsOf = (exam: Exam, scope: ScopePart[] = fullScope(exam)): ExamItem[] =>
  exam.sections.flatMap((s) => {
    const part = scope.find((p) => p.section === s.id);
    return s.groups
      .filter((g) => part?.groups.includes(g.number))
      .flatMap((group) =>
        group.questions.map((question) => ({
          key: questionKey(s.id, group.number, question.number),
          section: s.id,
          group,
          question,
        })),
      );
  });

/** Section time, pro rata for the share of its questions in scope (rounded up to a whole minute). */
export const minutesFor = (exam: Exam, scope: ScopePart[] = fullScope(exam)) => {
  const items = itemsOf(exam, scope);
  return exam.sections.reduce((sum, s) => {
    const all = s.groups.reduce((n, g) => n + g.questions.length, 0);
    const picked = items.filter((i) => i.section === s.id).length;
    return sum + (all ? Math.ceil((s.durationMinutes * picked) / all) : 0);
  }, 0);
};

export const remainingMs = (
  a: Pick<Attempt, "durationMs" | "elapsedMs" | "resumedAt">,
  now: number,
) => Math.max(0, a.durationMs - a.elapsedMs - (a.resumedAt === null ? 0 : now - a.resumedAt));

export function formatClock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

export interface Score {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  /** Questions without an answer key: counted in `total`, left out of `accuracy`. */
  ungraded: number;
  /** Raw share of correct answers among gradable questions, 0–100. Not a JLPT scaled score. */
  accuracy: number;
}

export type Verdict = "correct" | "wrong" | "unanswered" | "ungraded";

export const verdictOf = (item: ExamItem, chosen: number | undefined): Verdict =>
  item.question.answer === undefined
    ? "ungraded"
    : chosen === undefined
      ? "unanswered"
      : chosen === item.question.answer
        ? "correct"
        : "wrong";

export function score(items: ExamItem[], answers: Attempt["answers"]): Score {
  const n = { correct: 0, wrong: 0, unanswered: 0, ungraded: 0 };
  for (const item of items) n[verdictOf(item, answers[item.key])]++;
  const gradable = items.length - n.ungraded;
  return {
    total: items.length,
    ...n,
    accuracy: gradable ? Math.round((n.correct / gradable) * 1000) / 10 : 0,
  };
}
