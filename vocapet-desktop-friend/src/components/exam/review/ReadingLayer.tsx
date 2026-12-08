import type { MouseEvent } from "react";
import type { PageAnalysis, PageText, PageWord } from "@/api/jlptReview.api";
import { lineStyle, pieces, unpad } from "@/lib/exam/pageText";
import type { ExamImage } from "@/types/exam";

export interface Chosen {
  line: number;
  index: number;
}

const MARK: Record<PageWord["status"], string> = {
  SAVED: "bg-yellow-300/70",
  REVIEW:
    "bg-yellow-200/50 underline decoration-amber-600 decoration-dashed decoration-2 underline-offset-2",
  UNSAVED: "",
};

/**
 * The page's text laid over its image: invisible, selectable, and aligned with what is printed. Saved words are
 * marked yellow, the picked word green. `multiply` makes the marks work like a highlighter over the print. Each
 * line sits in the box the reader found and is sized to fill it, so a word is where its characters fall.
 */
export function ReadingLayer({
  image,
  text,
  words,
  chosen,
  onPick,
}: {
  image: ExamImage;
  text: PageText;
  words: PageAnalysis | undefined;
  chosen: Chosen | null;
  onPick: (line: number, index: number, anchor: DOMRect) => void;
}) {
  // Without the file size the boxes cannot be placed; every exam image has it.
  if (!image.width || !image.height) return null;
  const natural = { width: image.width, height: image.height };
  const click = (line: number) => (e: MouseEvent) => {
    // A drag ends with a click too; a word is picked by a plain click only, selecting is left to the browser.
    if (!window.getSelection()?.isCollapsed) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-word]");
    if (el) onPick(line, Number(el.dataset.word), el.getBoundingClientRect());
  };
  return (
    <div
      aria-hidden
      lang="ja"
      data-reading-layer=""
      className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-multiply"
    >
      {text.lines.map((line, l) => {
        const rect = unpad(line.box, natural);
        if (!rect) return null;
        const parts = pieces(line.text, words?.lines[l]) ?? [{ text: line.text, word: -1 }];
        return (
          <div
            key={l}
            onClick={click(l)}
            style={{ position: "absolute", ...lineStyle(rect, line.text, natural) }}
            className="pointer-events-auto cursor-text whitespace-pre text-transparent selection:bg-primary/30 selection:text-transparent"
          >
            {parts.map((part, i) => {
              const word = part.word >= 0 ? words?.lines[l][part.word] : undefined;
              if (!word?.content) return <span key={i}>{part.text}</span>;
              const picked = chosen?.line === l && chosen.index === part.word;
              return (
                <span
                  key={i}
                  data-word={part.word}
                  className={`cursor-pointer rounded-[2px] ${picked ? "bg-green-500/40" : MARK[word.status]}`}
                >
                  {part.text}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
