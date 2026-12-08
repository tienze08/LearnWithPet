// JLPT Exam Center data model. An exam describes its own structure: nothing assumes a fixed set of sections or 問題.

export type SectionId = "vocab" | "grammar" | "reading" | "listening";

/** A crop of a scanned paper; width and height are the file's pixels. */
export interface ExamImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface ExamQuestion {
  /** Local number: restarts in each 問題 for some exams, so identity is section + group + number. */
  number: number;
  /** Japanese text, furigana as "{漢字|かんじ}"; empty when the question is only an image or only audio. */
  prompt: string;
  /** Reading stimulus. */
  passage?: string;
  /** Scanned stimulus and question, in reading order. The choices are then just their printed numbers. */
  images?: ExamImage[];
  audio?: { src: string; durationSeconds: number };
  choices: string[];
  /** Index into `choices`; absent while there is no answer key. */
  answer?: number;
  explanation?: string;
}

export interface QuestionGroup {
  /** The N of 問題N. */
  number: number;
  instruction?: string;
  instructionImages?: ExamImage[];
  questions: ExamQuestion[];
}

export interface ExamSection {
  id: SectionId;
  durationMinutes: number;
  groups: QuestionGroup[];
}

export interface Exam {
  id: string;
  level: "N1" | "N2" | "N3" | "N4" | "N5";
  year: number;
  month: 7 | 12;
  /** True for placeholder content; the UI labels it as such. */
  sample: boolean;
  sections: ExamSection[];
}

export type ExamMode = "mock" | "practice";

/** What an attempt covers: the whole exam, or some 問題 of a section. */
export interface ScopePart {
  section: SectionId;
  groups: number[];
}

export interface Attempt {
  id: string;
  examId: string;
  /** User id: attempts live in this browser, so each account sees only its own. */
  owner: number;
  mode: ExamMode;
  scope: ScopePart[];
  /** Question key -> chosen choice index. */
  answers: Record<string, number>;
  flags: string[];
  /** Index of the question on screen. */
  current: number;
  /** Group keys whose answers were shown (practice only); those answers are locked. */
  revealed: string[];
  durationMs: number;
  /** Time used before `resumedAt`. */
  elapsedMs: number;
  /** null while paused or submitted. */
  resumedAt: number | null;
  startedAt: number;
  submittedAt: number | null;
}
