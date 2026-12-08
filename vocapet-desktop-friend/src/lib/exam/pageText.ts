// Putting the reader's lines on the exam image. Pure, so it runs in Node checks.
import type { PageLine, PageWord } from "@/api/jlptReview.api";

/** A rectangle as fractions (0-1) of the shown image. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The box of a line on the image. The reader saw the page on a square canvas (see `squareJpeg`), with the image at
 * the top left, so its 0-1000 values are fractions of the longer side: dividing by the image's own sides gives
 * fractions of the image. Null when nothing of the box is on the image.
 */
export function unpad(
  box: PageLine["box"],
  natural: { width: number; height: number },
): Rect | null {
  const side = Math.max(natural.width, natural.height);
  const left = (box.xmin / 1000) * (side / natural.width);
  const top = (box.ymin / 1000) * (side / natural.height);
  const right = Math.min(1, (box.xmax / 1000) * (side / natural.width));
  const bottom = Math.min(1, (box.ymax / 1000) * (side / natural.height));
  return right > left && bottom > top && left < 1 && top < 1
    ? { left, top, width: right - left, height: bottom - top }
    : null;
}

/** Width of a character in em: Latin letters and digits are half-width in print, everything else full. */
const weight = (ch: string) => (/[ -~｡-ﾟ]/.test(ch) ? 0.5 : 1);
export const textWeight = (text: string) => [...text].reduce((sum, ch) => sum + weight(ch), 0);

/**
 * Closing marks (。、」）) have their ink in the left half of their cell and opening marks (「（) in the right half,
 * so a printed line is half a cell shorter at that end than its character count says.
 */
const blankEnd = (text: string) => (/[。、，．」』）】〕]$/.test(text) ? 0.5 : 0);
const blankStart = (text: string) => (/^[「『（【〔]/.test(text) ? 0.5 : 0);

/**
 * CSS for one line, in percent of the image and `cqw` (percent of the image's width, from a container query), so
 * it follows the image through zoom and a narrow column. The font size fills the box width with the line's
 * characters; that is also what places each word: it sits where its characters fall in the line.
 */
export function lineStyle(rect: Rect, text: string, natural: { width: number; height: number }) {
  const lead = blankStart(text);
  const inked = Math.max(1, textWeight(text) - lead - blankEnd(text));
  const em = (rect.width * 100) / inked;
  return {
    left: `${rect.left * 100 - lead * em}%`,
    top: `${rect.top * 100}%`,
    width: `${rect.width * 100 + (lead + blankEnd(text)) * em}%`,
    height: `${rect.height * 100}%`,
    fontSize: `${em}cqw`,
    lineHeight: `${rect.height * (natural.height / natural.width) * 100}cqw`,
  };
}

export interface Piece {
  text: string;
  /** Index into the line's words, or -1 for text no word covers. */
  word: number;
}

/**
 * The line cut at its words, in order, so a rendered line reads exactly as the text. Null when the words do not
 * describe this text (the lines changed), and the caller then shows the line unmarked.
 */
export function pieces(text: string, words: PageWord[] | undefined): Piece[] | null {
  if (!words) return null;
  const out: Piece[] = [];
  let at = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.start < at || w.end > text.length || text.slice(w.start, w.end) !== w.surface)
      return null;
    if (w.start > at) out.push({ text: text.slice(at, w.start), word: -1 });
    out.push({ text: w.surface, word: i });
    at = w.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), word: -1 });
  return out;
}

/** The words of the page worth listing: one entry per word, however often it appears. */
export interface Entry {
  key: string;
  word: PageWord;
  /** The line it was first seen in, as the example sentence. */
  sentence: string;
  line: number;
  index: number;
}

export function entries(lines: string[], words: PageWord[][] | undefined): Entry[] {
  const seen = new Map<string, Entry>();
  words?.forEach((line, l) =>
    line.forEach((word, index) => {
      if (!word.content) return;
      const key = word.card ? `card:${word.card.id}` : word.base;
      if (!seen.has(key))
        seen.set(key, { key, word, sentence: sentenceOf(lines[l], word), line: l, index });
    }),
  );
  return [...seen.values()];
}

/** The sentence of a line that holds the word. */
export function sentenceOf(line: string, word: Pick<PageWord, "start">): string {
  const parts = line.match(/[^。！？]*[。！？]?/g) ?? [line];
  let at = 0;
  for (const p of parts) {
    if (word.start < at + p.length) return p.trim() || line;
    at += p.length;
  }
  return line;
}
