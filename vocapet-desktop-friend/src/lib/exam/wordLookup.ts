// Suggestions for the vocabulary form, from data the app already has. Nothing is guessed: no entry, no suggestion.
import { HANVIET } from "../../data/kanji-vi";

// Han script, rare kanji outside the BMP included: skipping one would give a partial reading.
const KANJI = /\p{Script=Han}/u;

const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/**
 * Sino-Vietnamese reading of a word from the imported Unihan data ("延期" -> "Diên Kỳ").
 * Empty when the word has no kanji, or any kanji is missing from the dataset (a partial reading would mislead).
 */
export function hanVietOf(word: string): string {
  const kanji = [...word].filter((c) => KANJI.test(c));
  if (!kanji.length) return "";
  const parts = kanji.map((c) => HANVIET[c]?.hv[0]);
  return parts.every(Boolean) ? parts.map((p) => title(p as string)).join(" ") : "";
}

/** The catalog entry spelled exactly like `word`, if there is one. */
export function exactMatch<T extends { expression: string | null; kana: string }>(
  word: string,
  words: T[],
): T | undefined {
  return words.find((w) => (w.expression ?? w.kana) === word);
}
