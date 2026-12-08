import { useState } from "react";
import { Bookmark } from "lucide-react";
import { SECTION_META } from "@/lib/exam/labels";
import type { ExamItem } from "@/lib/exam/session";
import type { Attempt, SectionId } from "@/types/exam";

// Stable, so it runs only when a button becomes the current one.
const scrollToCurrent = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

/** Every question of the attempt, by section and 問題, with its state; click to jump. */
export function QuestionNavigator({
  items,
  attempt,
  onGo,
}: {
  items: ExamItem[];
  attempt: Attempt;
  onGo: (index: number) => void;
}) {
  const current = attempt.current;
  // The section shown follows the current question until another tab is picked.
  const [picked, setPicked] = useState<{ at: number; section: SectionId } | null>(null);
  const section = picked?.at === current ? picked.section : items[current].section;
  const sections = [...new Set(items.map((i) => i.section))];
  const groups = [...new Set(items.filter((i) => i.section === section).map((i) => i.group))];
  const flagged = items.flatMap((item, i) => (attempt.flags.includes(item.key) ? [i] : []));

  return (
    <nav aria-label="Danh sách câu hỏi" className="flex min-h-0 flex-col gap-4">
      <h2 className="font-bold">Danh sách câu hỏi</h2>
      {sections.length > 1 && (
        <div role="group" aria-label="Phần thi" className="grid grid-cols-2 gap-1.5">
          {sections.map((s) => (
            <button
              key={s}
              type="button"
              lang="ja"
              className="ref-chip !min-h-11 justify-center !px-2"
              aria-pressed={s === section}
              onClick={() => setPicked({ at: current, section: s })}
            >
              {SECTION_META[s].ja}
            </button>
          ))}
        </div>
      )}

      {/* Only this part scrolls in the sidebar, so the legend and the review button stay in view. */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-1">
        {groups.map((group) => (
          <div key={group.number} className="space-y-2">
            <h3 lang="ja" className="text-sm font-semibold text-muted-foreground">
              問題{group.number}
            </h3>
            <ol className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2">
              {items.map((item, i) => {
                if (item.group !== group) return null;
                const answered = attempt.answers[item.key] !== undefined;
                const marked = attempt.flags.includes(item.key);
                return (
                  <li key={item.key} className="grid place-items-center">
                    <button
                      type="button"
                      ref={i === current ? scrollToCurrent : undefined}
                      onClick={() => onGo(i)}
                      aria-current={i === current ? "step" : undefined}
                      aria-label={`問題${group.number} câu ${item.question.number}, ${
                        answered ? "đã trả lời" : "chưa làm"
                      }${marked ? ", đã đánh dấu" : ""}`}
                      className={`relative h-11 w-11 rounded-full border text-sm font-semibold tabular-nums transition-transform hover:-translate-y-px ${
                        marked
                          ? "border-butter bg-butter"
                          : answered
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-sheet"
                      } ${i === current ? "ring-2 ring-primary ring-offset-2" : ""}`}
                    >
                      {item.question.number}
                      {marked && (
                        <Bookmark
                          aria-hidden
                          className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 fill-ochre text-ochre"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>

      <ul className="space-y-1.5 border-t border-border pt-3 text-xs">
        {[
          ["border-primary bg-primary", "Đã trả lời"],
          ["border-butter bg-butter", "Đánh dấu xem lại"],
          ["border-border bg-sheet", "Chưa làm"],
        ].map(([swatch, label]) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden className={`h-3.5 w-3.5 rounded-full border ${swatch}`} />
            {label}
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="studio-btn studio-btn-quiet w-full !rounded-full !border-border"
        disabled={!flagged.length}
        // The next flagged question after this one, wrapping round.
        onClick={() => onGo(flagged.find((i) => i > current) ?? flagged[0])}
      >
        <Bookmark aria-hidden className="h-4 w-4" /> Xem lại ({flagged.length})
      </button>
    </nav>
  );
}
