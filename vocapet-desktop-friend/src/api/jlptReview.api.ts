import { apiFetch } from "./client";
import { notebookQuery } from "@/lib/exam/notebook";
import type { PartOfSpeech } from "@/types/vocabulary";

const BASE = "/api/japanese/jlpt-review";

/** Where a note came from. The exam itself is static app data, so this is only a reference. */
export interface ReviewSource {
  examId: string;
  /** "section:group:number" (see questionKey in lib/exam/session). */
  questionKey: string;
  attemptId?: string | null;
  section: string;
  level: string;
  examYear: number;
  examMonth: number;
}

export interface VocabInput {
  source: ReviewSource;
  word: string;
  reading?: string;
  hanViet?: string;
  meaning: string;
  partOfSpeech: PartOfSpeech;
  example?: string;
  exampleMeaning?: string;
  note?: string;
  linkVocabularyId?: number;
}

export interface VocabNote {
  id: number;
  vocabularyId: number;
  deckId: number;
  deckName: string;
  word: string;
  reading: string | null;
  hanViet: string | null;
  meaning: string;
  example: string | null;
  exampleMeaning: string | null;
  note: string | null;
  source: ReviewSource;
  createdAt: string;
}

export interface VocabSaved {
  note: VocabNote;
  /** The word was already a flashcard, so the note points at it. */
  linked: boolean;
  created: boolean;
}

export interface GrammarInput {
  source: ReviewSource;
  grammarId?: string;
  pattern: string;
  meaning?: string;
  usage?: string;
  example?: string;
  exampleMeaning?: string;
  note?: string;
}

export interface GrammarNote extends Omit<GrammarInput, "source"> {
  id: number;
  source: ReviewSource;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewNotes {
  vocabulary: VocabNote[];
  grammar: GrammarNote[];
}

export interface NotebookFilter {
  level?: string;
  examId?: string;
  section?: string;
  q?: string;
}

export interface TutorInput {
  question: string;
  examId: string;
  examName?: string;
  level?: string;
  section?: string;
  instruction?: string;
  passage?: string;
  prompt?: string;
  choices: string[];
  correctChoice?: number;
  chosenChoice?: number;
}

export interface Definition {
  reading: string | null;
  meaning: string;
  partOfSpeech: PartOfSpeech | null;
}

const send = <T>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`${BASE}${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const getQuestionNotesApi = (examId: string, questionKey: string) =>
  send<ReviewNotes>("GET", `/question?${new URLSearchParams({ examId, questionKey })}`);

export const getNotebookApi = (filter: NotebookFilter) =>
  send<ReviewNotes>("GET", `/notebook?${notebookQuery({ ...filter })}`);

export const saveVocabApi = (input: VocabInput) => send<VocabSaved>("POST", "/vocabulary", input);
export const deleteVocabNoteApi = (id: number) => send<void>("DELETE", `/vocabulary/${id}`);
export const saveGrammarApi = (input: GrammarInput) => send<GrammarNote>("POST", "/grammar", input);
export const updateGrammarApi = (id: number, input: GrammarInput) =>
  send<GrammarNote>("PUT", `/grammar/${id}`, input);
export const deleteGrammarApi = (id: number) => send<void>("DELETE", `/grammar/${id}`);
export const askTutorApi = (input: TutorInput) => send<{ answer: string }>("POST", "/tutor", input);
/** Reads a whole page image in one request: text lines with boxes. Nothing is stored. */
export const readPageApi = (imageBase64: string, mimeType: string) =>
  send<PageText>("POST", "/page-ocr", { imageBase64, mimeType });
/** Splits lines into words and marks the signed-in learner's flashcards among them. */
export const analyzePageApi = (lines: string[]) =>
  send<PageAnalysis>("POST", "/analyze", { lines });
/** AI suggestion for a word the library lacks. Nothing is stored. */
export const defineWordApi = (word: string, sentence?: string) =>
  send<Definition>("POST", "/define", { word, sentence });

/** A line of the page: `box` is [ymin, xmin, ymax, xmax] on a 0-1000 scale of the (square) image that was sent. */
export interface PageLine {
  text: string;
  reading: string | null;
  box: { ymin: number; xmin: number; ymax: number; xmax: number };
}
export interface PageText {
  lines: PageLine[];
}
export type MatchStatus = "SAVED" | "UNSAVED" | "REVIEW";
export interface FlashCard {
  id: number;
  word: string;
  reading: string | null;
  hanViet: string | null;
  meaning: string | null;
  deckId: number;
  deckName: string;
  srsStatus: "NEW" | "LEARNING" | "MASTERED";
}
/** A word of a line: characters start..end of the line. Only `content` words count as vocabulary. */
export interface PageWord {
  surface: string;
  start: number;
  end: number;
  base: string;
  reading: string | null;
  content: boolean;
  status: MatchStatus;
  card: FlashCard | null;
  candidates: FlashCard[];
  suggestion: { reading: string; meaning: string } | null;
  note: string | null;
}
export interface PageAnalysis {
  lines: PageWord[][];
}
