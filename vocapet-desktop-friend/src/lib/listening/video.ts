// Pure helpers for video lessons, so they also run in Node checks.
import { parseFurigana } from "@/lib/japanese/grammar/furigana";
import type { RubySegment } from "@/lib/japanese/kanji-map/types";
import type { Difficulty, Line } from "./types";

/** The line being spoken at `time`, or -1 between lines. */
export const lineAt = (lines: { start: number; end: number }[], time: number) =>
  lines.findIndex((l) => time >= l.start && time < l.end);

/** Mode is part of the id, so dictation and fill-in progress never mix. */
export const segmentQuestionId = (lessonId: string, mode: "dictation" | "fill", lineId: string) =>
  `${lessonId}/${mode}.${lineId}`;

export interface Token {
  text: string;
  /** Reading, for the dot count. */
  kana: string;
  ruby: RubySegment[];
  /** False for punctuation, which is always shown. */
  word: boolean;
}

/** The sentence cut into words by the platform's segmenter, never inside a furigana group. */
export function tokensOf(line: Pick<Line, "japanese" | "furigana">): Token[] {
  let at = 0;
  const spans = parseFurigana(line.furigana ?? line.japanese).map((s) => ({
    ...s,
    from: at,
    to: (at += s.t.length),
  }));
  const inRuby = (i: number) => spans.some((s) => s.r && i > s.from && i < s.to);
  const tokens: Token[] = [];
  let from = 0;
  let word = false;
  const segments = new Intl.Segmenter("ja", { granularity: "word" }).segment(line.japanese);
  for (const part of segments) {
    word ||= !!part.isWordLike;
    const to = part.index + part.segment.length;
    if (inRuby(to)) continue;
    const ruby = spans
      .filter((s) => s.from < to && s.to > from)
      .map(
        (s): RubySegment =>
          s.r ? { t: s.t, r: s.r } : { t: s.t.slice(Math.max(0, from - s.from), to - s.from) },
      );
    tokens.push({
      text: line.japanese.slice(from, to),
      kana: ruby.map((s) => s.r ?? s.t).join(""),
      ruby,
      word,
    });
    from = to;
    word = false;
  }
  return tokens;
}

/** Share of the words a level hides: the less hidden, the more the sentence itself hints. */
const HIDDEN: Record<Difficulty, number> = { EASY: 1 / 6, MEDIUM: 1 / 2, HARD: 1 };

/** Token indexes to hide. Kanji and katakana words go first, then longer ones; the same every time. */
export function hiddenTokens(tokens: Token[], level: Difficulty): Set<number> {
  const words = tokens.flatMap((t, i) => (t.word ? [{ i, t }] : []));
  const weight = (t: Token) =>
    (/[\p{Script=Han}\p{Script=Katakana}]/u.test(t.text) ? 100 : 0) + t.kana.length;
  words.sort((a, b) => weight(b.t) - weight(a.t) || a.i - b.i);
  return new Set(words.slice(0, Math.ceil(words.length * HIDDEN[level])).map((w) => w.i));
}
