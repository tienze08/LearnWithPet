import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { QuestionContent } from "@/components/exam/QuestionContent";
import { SelectionLookup } from "@/components/exam/review/SelectionLookup";
import { ReviewPanel } from "@/components/exam/review/ReviewPanel";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/tango/shared";
import { useExamQuery } from "@/hooks/queries/exam.queries";
import { useMyAttempts } from "@/hooks/stores/exam.store";
import { examName, SECTION_META } from "@/lib/exam/labels";
import { verdictOf } from "@/lib/exam/session";
import { findQuestion, parseQuestionKey, pickAttempt } from "@/lib/exam/source";

export const Route = createFileRoute("/app/japanese/exams/$examId/question")({
  validateSearch: (search: Record<string, unknown>): { key?: string } => ({
    key: typeof search.key === "string" ? search.key : undefined,
  }),
  component: QuestionPreview,
});

const VERDICT = {
  correct: "Bạn đã trả lời đúng",
  wrong: "Bạn đã trả lời sai",
  unanswered: "Bạn chưa trả lời câu này",
  ungraded: "Câu này chưa có đáp án",
} as const;

/** One question of an exam on its own, with the notes panel. Needs no attempt: a past answer shows only if one exists. */
function QuestionPreview() {
  const { examId } = Route.useParams();
  const { key } = Route.useSearch();
  const exam = useExamQuery(examId);
  const { attempts } = useMyAttempts();

  const back = (
    <Link
      to="/app/japanese/exams/notebook"
      className="studio-link inline-flex min-h-11 items-center gap-1"
    >
      <ArrowLeft aria-hidden className="h-4 w-4" /> Về Sổ tay JLPT
    </Link>
  );
  if (exam.isPending) return <LoadingBlock rows={4} label="Đang tải câu hỏi" />;
  if (exam.isError) return <ErrorBlock error={exam.error} onRetry={() => exam.refetch()} />;

  const ref = key ? parseQuestionKey(key) : null;
  const item = key ? findQuestion(exam.data, key) : undefined;
  if (!key || !ref || !item) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        {back}
        <EmptyBlock title="Không tìm thấy câu hỏi này">
          Đề thi hoặc câu hỏi đã được cập nhật nên không còn khớp với ghi chú.
        </EmptyBlock>
      </div>
    );
  }

  const attempt = pickAttempt(attempts, { examId });
  const chosen = attempt?.answers[key];
  const verdict = attempt ? verdictOf(item, chosen) : undefined;
  const meta = SECTION_META[item.section];

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      {back}
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_26rem] xl:items-start xl:gap-5">
        <section className="ref-card !bg-sheet min-w-0 space-y-3 p-4 sm:p-6">
          <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {examName(exam.data)} ·{" "}
              <span lang="ja" className="font-semibold">
                {meta.ja}
              </span>{" "}
              ({meta.vi})
            </span>
            {verdict && (
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold">
                {VERDICT[verdict]}
              </span>
            )}
          </p>
          <SelectionLookup exam={exam.data} item={item} attemptId={attempt?.id}>
            <QuestionContent item={item} chosen={chosen} showAnswer />
          </SelectionLookup>
          <p className="text-sm text-muted-foreground">
            Tô đen một từ trong câu hỏi để tra nghĩa và thêm nhanh vào Flashcards.
          </p>
          {!attempt && (
            <p className="studio-note text-sm">
              Chưa có bài làm nào của bạn trên trình duyệt này, nên đây là xem trước câu hỏi với đáp
              án đúng.
            </p>
          )}
        </section>
        <aside
          aria-label="Ôn tập và ghi chú"
          className="ref-card !bg-sheet mt-4 p-4 xl:sticky xl:top-4 xl:mt-0 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto"
        >
          <ReviewPanel exam={exam.data} item={item} attemptId={attempt?.id} chosen={chosen} />
        </aside>
      </div>
    </div>
  );
}
