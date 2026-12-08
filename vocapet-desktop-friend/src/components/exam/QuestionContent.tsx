import { useContext, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { ListeningPlayer } from "@/components/exam/ListeningPlayer";
import { ScanOverlay } from "@/components/exam/scanOverlay";
import { Ruby } from "@/components/kanji-map/Ruby";
import { parseFurigana } from "@/lib/japanese/grammar/furigana";
import type { ExamItem } from "@/lib/exam/session";
import type { ExamImage } from "@/types/exam";

const Ja = ({ text }: { text: string }) => <Ruby segments={parseFurigana(text)} />;
const LETTERS = "ABCDEF";

/** Scanned text is small on a phone: there it can be enlarged and panned inside its own box. */
function Scans({ images }: { images: ExamImage[] }) {
  const [zoomed, setZoomed] = useState(false);
  const overlay = useContext(ScanOverlay);
  return (
    <div className="mx-auto w-full max-w-2xl">
      <button
        type="button"
        className="ref-chip mb-1 ml-auto flex !min-h-11 sm:!hidden"
        aria-pressed={zoomed}
        onClick={() => setZoomed(!zoomed)}
      >
        Phóng to chữ
      </button>
      <div className="space-y-1 overflow-x-auto rounded-xl border border-border bg-white p-1 sm:p-2">
        {images.map((image) => (
          // The wrapper is as wide as the image, so anything laid over it (see ScanOverlay) scales with it.
          <div
            key={image.src}
            className={`relative [container-type:inline-size] ${zoomed ? "max-sm:w-[36rem] max-sm:max-w-none" : ""}`}
          >
            <img {...image} loading="lazy" className="block h-auto w-full" />
            {overlay?.(image)}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A question with its stimulus and choices. With `onChoose` it is answerable; with `showAnswer` it marks the
 * correct and the chosen choice and shows the explanation, when the data has one.
 */
export function QuestionContent({
  item,
  chosen,
  onChoose,
  showAnswer,
  action,
}: {
  item: ExamItem;
  chosen?: number;
  onChoose?: (choice: number) => void;
  showAnswer?: boolean;
  /** Top right of the card, e.g. the flag button. */
  action?: ReactNode;
}) {
  const { question: q, group } = item;
  const promptId = `q-${item.key}`;
  // On a scanned paper the choices are printed in the picture (or only spoken): the options are just their numbers.
  const numbered = q.choices.every((c, i) => c === String(i + 1));
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <span lang="ja" className="rounded-lg bg-primary-soft px-2.5 py-0.5 font-bold text-primary">
          問題{group.number}
        </span>
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          <span className="mr-2 font-semibold text-foreground">Câu {q.number}</span>
          {group.instruction && <Ja text={group.instruction} />}
        </p>
        {action}
      </div>

      {/* Keyed so a new question never inherits the previous one's player. */}
      {(item.section === "listening" || q.audio) && (
        <ListeningPlayer key={item.key} audio={q.audio} />
      )}
      {group.instructionImages && <Scans key={`i-${item.key}`} images={group.instructionImages} />}
      {q.images && <Scans key={`q-${item.key}`} images={q.images} />}
      {numbered && !q.images?.length && (
        <p className="text-sm">Câu này không in đề: nghe rồi chọn số đáp án.</p>
      )}
      {q.passage && (
        <div className="rounded-xl border border-border bg-background/60 p-4 text-lg [&_[lang=ja]]:leading-[2.2]">
          <Ja text={q.passage} />
        </div>
      )}

      {q.prompt && (
        <p id={promptId} className="text-xl [&_[lang=ja]]:leading-[2.2] sm:text-2xl">
          <Ja text={q.prompt} />
        </p>
      )}

      <div
        role="radiogroup"
        aria-labelledby={q.prompt ? promptId : undefined}
        aria-label={q.prompt ? undefined : `Đáp án câu ${q.number}`}
        className={numbered ? "grid grid-cols-2 gap-2.5 sm:grid-cols-4" : "space-y-2.5"}
      >
        {q.choices.map((choice, i) => (
          <AnswerOption
            key={i}
            name={item.key}
            letter={numbered ? undefined : LETTERS[i]}
            checked={chosen === i}
            disabled={!onChoose || showAnswer}
            mark={
              !showAnswer || q.answer === undefined
                ? undefined
                : q.answer === i
                  ? "correct"
                  : chosen === i
                    ? "wrong"
                    : undefined
            }
            onSelect={() => onChoose?.(i)}
          >
            {numbered ? <b>{choice}</b> : <Ja text={choice} />}
          </AnswerOption>
        ))}
      </div>

      {showAnswer && (
        <p className="studio-note text-sm">
          {q.answer === undefined && <b className="mr-1">Chưa có đáp án.</b>}
          {q.explanation ? <Ja text={q.explanation} /> : "Chưa có lời giải cho câu này."}
        </p>
      )}
    </div>
  );
}

function AnswerOption({
  name,
  letter,
  checked,
  disabled,
  mark,
  onSelect,
  children,
}: {
  name: string;
  letter?: string;
  checked: boolean;
  disabled?: boolean;
  mark?: "correct" | "wrong";
  onSelect: () => void;
  children: ReactNode;
}) {
  const tone =
    mark === "correct"
      ? "border-primary bg-primary-soft"
      : mark === "wrong"
        ? "border-destructive bg-rose"
        : checked
          ? "border-primary bg-primary-soft"
          : "border-border bg-sheet";
  return (
    <label
      className={`flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border-2 px-4 py-2 text-lg transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring ${tone} ${
        disabled ? "" : "cursor-pointer hover:border-primary"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="h-5 w-5 shrink-0 accent-[var(--primary)]"
      />
      {letter && <span className="font-semibold">{letter}.</span>}
      <span className={letter ? "min-w-0 flex-1 basis-44" : "flex-1"}>{children}</span>
      {mark && (
        <span
          className={`ml-auto flex shrink-0 items-center gap-1 text-xs font-bold ${
            mark === "correct" ? "text-primary" : "text-destructive"
          }`}
        >
          {mark === "correct" ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
          {mark === "wrong" ? "Bạn chọn sai" : checked ? "Bạn chọn đúng" : "Đáp án đúng"}
        </span>
      )}
    </label>
  );
}
