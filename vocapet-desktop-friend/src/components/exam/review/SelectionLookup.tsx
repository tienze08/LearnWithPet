import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { PageWord } from "@/api/jlptReview.api";
import { ScanOverlay } from "@/components/exam/scanOverlay";
import { usePageAnalysis } from "@/hooks/queries/jlptReview.queries";
import { readScan, useScans, type Engine, type Scan } from "@/lib/exam/pageReader";
import { sentenceOf } from "@/lib/exam/pageText";
import type { ExamItem } from "@/lib/exam/session";
import type { Exam } from "@/types/exam";
import { ReadingLayer, type Chosen } from "./ReadingLayer";
import { ScanControls } from "./ScanControls";
import { WordCard } from "./WordCard";

const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const MAX_CHARS = 20;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Pick {
  id: number;
  text: string;
  sentence?: string;
  /** Page coordinates. */
  anchor: Box;
  /** Set when a word of the reading mode was picked, not free text. */
  word?: PageWord;
  chosen?: Chosen & { src: string };
}

/** The text of a fragment without furigana, so selecting 延期 does not pick up えんき. */
const plainText = (node: DocumentFragment | Element) => {
  const copy = node.cloneNode(true) as DocumentFragment | Element;
  copy.querySelectorAll("rt,rp").forEach((n) => n.remove());
  return (copy.textContent ?? "").replace(/\s+/g, "");
};

const toPage = (r: DOMRect | Box): Box => ({
  left: r.left + window.scrollX,
  top: r.top + window.scrollY,
  width: r.width,
  height: r.height,
});

function readSelection(root: HTMLElement) {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const text = plainText(range.cloneContents());
  if (!text || [...text].length > MAX_CHARS || !JAPANESE.test(text)) return null;
  const block = (range.startContainer.parentElement ?? root).closest("[lang=ja]") ?? root;
  const sentence = plainText(block)
    .split(/(?<=[。！？])/)
    .find((s) => s.includes(text));
  return { text, sentence, anchor: toPage(range.getBoundingClientRect()) };
}

/**
 * Look a word up while doing a question. Selecting text in the question works as is. "Đọc thông minh" reads the
 * scanned pages once, lays their text over the images (selectable, and yellow where the word is already a
 * flashcard), and lists the page's vocabulary; a click or a selection opens the same card.
 */
export function SelectionLookup({
  exam,
  item,
  attemptId,
  children,
}: {
  exam: Exam;
  item: ExamItem;
  attemptId?: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const [pick, setPick] = useState<Pick | null>(null);

  // Every image of the question, but only the reading passage is offered for analysis; the rest is opt-in per image.
  const images = [...(item.group.instructionImages ?? []), ...(item.question.images ?? [])];
  const scans = useScans(exam.id, images);
  const analyses = usePageAnalysis(scans);
  const pages = scans.map((scan, i) => ({ ...scan, words: analyses[i] }));
  const passage = scans.filter((s) => s.image.alt.startsWith("Bài đọc"));
  const others = scans.filter((s) => !s.image.alt.startsWith("Bài đọc"));
  const hasScans = images.length > 0;
  const read = (targets: Scan[], engine: Engine) =>
    targets.forEach((s) => void readScan(s.key, s.image, engine).catch(() => undefined));

  // `selectionchange` also covers selecting with a keyboard or the touch handles; the delay waits for the gesture to end.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const next = root.current ? readSelection(root.current) : null;
        setPick((prev) => {
          if (next) {
            return prev?.text === next.text && !prev.word ? prev : { id: ++seq.current, ...next };
          }
          // A collapsed selection means a tap elsewhere; a picked word or a card being typed in stays.
          return prev?.word || document.activeElement?.closest("[data-word-card]") ? prev : null;
        });
      }, 250);
    };
    document.addEventListener("selectionchange", on);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", on);
    };
  }, []);

  const openWord = (src: string, line: number, index: number, anchor: DOMRect) => {
    const page = pages.find((p) => p.image.src === src);
    const word = page?.words.data?.lines[line]?.[index];
    const text = page?.text?.lines[line]?.text;
    if (!word || text === undefined) return;
    window.getSelection()?.removeAllRanges();
    setPick({
      id: ++seq.current,
      text: word.surface,
      sentence: sentenceOf(text, word),
      anchor: toPage(anchor),
      word,
      chosen: { src, line, index },
    });
  };

  return (
    <ScanOverlay.Provider
      value={(image) => {
        const page = pages.find((p) => p.image.src === image.src);
        if (!page?.text) return null;
        return (
          <ReadingLayer
            image={image}
            text={page.text}
            words={page.words.data}
            chosen={pick?.chosen?.src === image.src ? pick.chosen : null}
            onPick={(line, index, anchor) => openWord(image.src, line, index, anchor)}
          />
        );
      }}
    >
      <div
        ref={root}
        // Dragging across a scan would only pull the picture along; say how to select its text instead.
        onDragStart={(e) => {
          if (!(e.target instanceof HTMLImageElement)) return;
          e.preventDefault();
          if (hasScans && !pages.some((p) => p.text)) {
            toast("Chữ trong ảnh chưa bôi đen được", {
              id: "smart-hint",
              description: passage.length
                ? "Bấm “Phân tích từ vựng” để bôi đen chữ trong ảnh và tra từ."
                : "Mở “Đọc chữ trong ảnh” bên dưới để bôi đen chữ trong ảnh.",
            });
          }
        }}
      >
        {hasScans && <ScanControls passage={passage} others={others} onRead={read} />}
        {children}
        {pick && (
          <WordCard
            key={pick.id}
            anchor={pick.anchor}
            initialText={pick.text}
            sentence={pick.sentence}
            word={pick.word}
            exam={exam}
            item={item}
            attemptId={attemptId}
            onClose={() => setPick(null)}
          />
        )}
      </div>
    </ScanOverlay.Provider>
  );
}
