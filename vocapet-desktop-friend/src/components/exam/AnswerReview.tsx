import { useEffect, useState } from "react";
import { NotebookPen } from "lucide-react";
import { SelectionLookup } from "@/components/exam/review/SelectionLookup";
import { ReviewPanel } from "@/components/exam/review/ReviewPanel";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { QuestionContent } from "@/components/exam/QuestionContent";
import { EmptyBlock } from "@/components/tango/shared";
import { SECTION_META } from "@/lib/exam/labels";
import { verdictOf, type ExamItem, type Verdict } from "@/lib/exam/session";
import type { Attempt, Exam } from "@/types/exam";

const VERDICT: Record<Verdict, { label: string; className: string }> = {
  correct: { label: "Đúng", className: "bg-primary-soft text-primary" },
  wrong: { label: "Sai", className: "bg-rose text-destructive" },
  unanswered: { label: "Chưa trả lời", className: "bg-muted text-muted-foreground" },
  ungraded: { label: "Chưa có đáp án", className: "bg-butter text-foreground" },
};

/** True from the width where the notes panel sits beside the questions; narrower, it opens as a sheet. */
function useWide() {
  const query = "(min-width: 1280px)";
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

/** Every question of a submitted attempt with the chosen and the correct answer, and the review notes panel. */
export function AnswerReview({
  exam,
  attemptId,
  items,
  answers,
  focusKey,
}: {
  exam: Exam;
  attemptId: string;
  items: ExamItem[];
  answers: Attempt["answers"];
  /** A question to open straight away, e.g. coming back from the notebook. */
  focusKey?: string;
}) {
  const [filter, setFilter] = useState<Verdict | "all">("all");
  const wide = useWide();
  const [selectedKey, setSelectedKey] = useState(focusKey);
  const [sheetOpen, setSheetOpen] = useState(false);
  useEffect(() => {
    if (!focusKey) return;
    setSelectedKey(focusKey);
    document.getElementById(`card-${focusKey}`)?.scrollIntoView({ block: "center" });
  }, [focusKey]);
  const rows = items.map((item) => ({ item, verdict: verdictOf(item, answers[item.key]) }));
  const shown = rows.filter((r) => filter === "all" || r.verdict === filter);
  const filters = (["all", "wrong", "unanswered", "correct"] as const).map((f) => ({
    f,
    label: f === "all" ? "Tất cả" : VERDICT[f].label,
    count: f === "all" ? rows.length : rows.filter((r) => r.verdict === f).length,
  }));

  const selected = items.find((i) => i.key === (selectedKey ?? shown[0]?.item.key));

  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start xl:gap-5">
      <section aria-labelledby="review-title" className="min-w-0 space-y-4">
        <h2 id="review-title" className="studio-head text-2xl">
          Xem lại đáp án
        </h2>
        <div role="group" aria-label="Lọc câu hỏi" className="flex flex-wrap gap-2">
          {filters.map(({ f, label, count }) => (
            <button
              key={f}
              type="button"
              className="ref-chip !min-h-11"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {label} ({count})
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Tô đen một từ trong câu hỏi để tra nghĩa và thêm nhanh vào Flashcards.
        </p>
        {shown.length === 0 && <EmptyBlock title="Không có câu nào trong nhóm này" />}
        <ol className="space-y-4">
          {shown.map(({ item, verdict }) => (
            // Off-screen cards are not rendered until scrolled to: a full exam has about a hundred.
            <li
              key={item.key}
              id={`card-${item.key}`}
              data-selected={wide && selected?.key === item.key}
              className="ref-card data-[selected=true]:ring-2 data-[selected=true]:ring-primary !bg-sheet space-y-3 p-4 [content-visibility:auto] [contain-intrinsic-size:auto_30rem] sm:p-6"
            >
              <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <span lang="ja" className="font-semibold">
                    {SECTION_META[item.section].ja}
                  </span>{" "}
                  ({SECTION_META[item.section].vi})
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${VERDICT[verdict].className}`}
                >
                  {VERDICT[verdict].label}
                </span>
              </p>
              <SelectionLookup exam={exam} item={item} attemptId={attemptId}>
                <QuestionContent item={item} chosen={answers[item.key]} showAnswer />
              </SelectionLookup>
              <button
                type="button"
                className="studio-btn studio-btn-quiet !min-h-11 !rounded-full !border-border"
                aria-pressed={wide && selected?.key === item.key}
                onClick={() => {
                  setSelectedKey(item.key);
                  setSheetOpen(true);
                }}
              >
                <NotebookPen aria-hidden className="h-4 w-4" /> Ôn tập & Ghi chú
              </button>
            </li>
          ))}
        </ol>
      </section>
      {selected && wide && (
        <aside
          aria-label="Ôn tập và ghi chú"
          className="ref-card !bg-sheet sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto p-4"
        >
          <ReviewPanel
            exam={exam}
            item={selected}
            attemptId={attemptId}
            chosen={answers[selected.key]}
          />
        </aside>
      )}
      {selected && !wide && (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto rounded-t-3xl">
            <SheetTitle className="sr-only">Ôn tập & Ghi chú</SheetTitle>
            <SheetDescription className="sr-only">
              Lưu từ vựng, ghi chú ngữ pháp và hỏi AI về câu {selected.question.number}.
            </SheetDescription>
            <ReviewPanel
              exam={exam}
              item={selected}
              attemptId={attemptId}
              chosen={answers[selected.key]}
            />
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
