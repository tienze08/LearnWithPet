import { useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, EyeOff, Home, Puzzle, RotateCcw } from "lucide-react";
import { AnswerReview } from "@/components/exam/AnswerReview";
import { AttemptGate, SampleNotice, StartButton } from "@/components/exam/shared";
import { Cat } from "@/components/ref/Cat";
import { Landscape } from "@/components/ref/Landscape";
import { EmptyBlock, ProgressRing } from "@/components/tango/shared";
import { examName, formatPercent, SECTION_META } from "@/lib/exam/labels";
import { itemsOf, score, type Score } from "@/lib/exam/session";
import type { Attempt, Exam, SectionId } from "@/types/exam";

export const Route = createFileRoute("/app/japanese/exams/$examId/result/$attemptId")({
  validateSearch: (search: Record<string, unknown>): { review?: boolean; q?: string } => ({
    // Opening a question from the notebook (?q=) shows the review too.
    review: search.review === true || typeof search.q === "string" || undefined,
    q: typeof search.q === "string" ? search.q : undefined,
  }),
  component: ResultPage,
});

function ResultPage() {
  const { examId, attemptId } = Route.useParams();
  return (
    <AttemptGate examId={examId} attemptId={attemptId}>
      {(exam, attempt) =>
        attempt.submittedAt === null ? (
          // Nothing about right or wrong is shown before the attempt is handed in.
          <div className="mx-auto max-w-3xl">
            <EmptyBlock title="Bài này chưa nộp">
              <Link
                to="/app/japanese/exams/$examId/attempt/$attemptId"
                params={{ examId, attemptId }}
                className="studio-link inline-flex min-h-11 items-center"
              >
                Tiếp tục làm bài
              </Link>
            </EmptyBlock>
          </div>
        ) : (
          <ExamResults key={attempt.id} exam={exam} attempt={attempt} />
        )
      }
    </AttemptGate>
  );
}

function ExamResults({ exam, attempt }: { exam: Exam; attempt: Attempt }) {
  const { review, q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const reviewRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (review) reviewRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [review]);

  const items = itemsOf(exam, attempt.scope);
  const total = score(items, attempt.answers);
  const sections = [...new Set(items.map((i) => i.section))];
  const practice = attempt.mode === "practice";
  const message =
    total.accuracy >= 75
      ? "Rất tốt! Bạn đang tiến rất gần mục tiêu."
      : "Mỗi lần làm đề là một bước tiến. Xem lại đáp án để biết nên ôn gì tiếp.";

  return (
    <div className={`mx-auto space-y-5 ${review ? "max-w-7xl" : "max-w-5xl"}`}>
      <header className="ref-card relative isolate flex flex-col items-center gap-3 overflow-hidden p-6 text-center sm:flex-row sm:justify-center sm:gap-8">
        <Landscape variant="plan" className="-z-10 opacity-80" />
        <Cat pose="cheer" className="max-h-44 w-36 object-contain" />
        <div>
          <h1 className="studio-head text-3xl sm:text-4xl">
            {practice ? "Hoàn thành phần luyện tập!" : "Hoàn thành bài thi!"}
          </h1>
          <p className="mt-2 font-semibold">Bạn đã hoàn thành {examName(exam)}</p>
          <p className="mt-1 max-w-md text-muted-foreground">{message}</p>
        </div>
      </header>

      {exam.sample && <SampleNotice />}

      <div className="ref-card !bg-sheet grid gap-6 p-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <section
          aria-label="Kết quả chung"
          className="flex flex-col items-center gap-3 [&_[role=progressbar]>span]:!text-4xl"
        >
          <ProgressRing
            value={total.accuracy}
            label="Tỉ lệ đúng"
            size={184}
            text={formatPercent(total.accuracy)}
          />
          <p className="text-lg tabular-nums">
            <b className="text-3xl">{total.correct}</b> / {total.total} câu đúng
          </p>
          <dl className="grid w-full grid-cols-3 text-center text-sm">
            {(
              [
                ["Đúng", total.correct],
                ["Sai", total.wrong],
                ["Bỏ trống", total.unanswered],
              ] as const
            ).map(([label, n]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-xl font-bold tabular-nums">{n}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="by-section" className="space-y-3">
          <h2 id="by-section" className="text-lg font-bold">
            Kết quả theo phần
          </h2>
          <ul className="space-y-3">
            {sections.map((s) => (
              <SectionScoreCard
                key={s}
                section={s}
                result={score(
                  items.filter((i) => i.section === s),
                  attempt.answers,
                )}
              />
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Đây là số câu đúng và tỉ lệ đúng, không phải điểm quy đổi chính thức của JLPT.
            {total.ungraded > 0 && ` ${total.ungraded} câu chưa có đáp án nên không tính tỉ lệ.`}
          </p>
        </section>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="studio-btn studio-btn-quiet !rounded-full !border-border !bg-sheet"
          aria-expanded={!!review}
          onClick={() =>
            navigate({
              search: { review: !review || undefined, q: undefined },
              replace: true,
              resetScroll: false,
            })
          }
        >
          {review ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {review ? "Ẩn đáp án" : "Xem lại đáp án"}
        </button>
        <StartButton
          exam={exam}
          mode={attempt.mode}
          scope={attempt.scope}
          className="studio-btn studio-btn-quiet !rounded-full !border-border !bg-sheet"
        >
          <RotateCcw aria-hidden className="h-4 w-4" /> Làm lại bài
        </StartButton>
        <Link to="/app/japanese/exams" className="studio-btn !rounded-full">
          <Home aria-hidden className="h-4 w-4" /> Về danh sách đề
        </Link>
      </div>

      {review && (
        <div ref={reviewRef} className="scroll-mt-4">
          <AnswerReview
            exam={exam}
            attemptId={attempt.id}
            items={items}
            answers={attempt.answers}
            focusKey={q}
          />
        </div>
      )}
    </div>
  );
}

function SectionScoreCard({ section, result }: { section: SectionId; result: Score }) {
  const meta = SECTION_META[section];
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[11rem_1fr_auto]">
      <p className={`flex items-center gap-2 rounded-xl px-3 py-2 ${meta.soft}`}>
        <Puzzle aria-hidden className={`h-5 w-5 shrink-0 fill-current ${meta.ink}`} />
        <span className="min-w-0">
          <span lang="ja" className="block font-bold">
            {meta.ja}
          </span>
          <span className="block text-xs">{meta.vi}</span>
        </span>
      </p>
      <div
        aria-hidden
        className="order-last col-span-2 h-3 overflow-hidden rounded-full bg-surface-2 sm:order-none sm:col-span-1"
      >
        <div
          className={`h-full rounded-full ${meta.fill}`}
          style={{ width: `${result.accuracy}%` }}
        />
      </div>
      <p className="text-right tabular-nums">
        <b className="block text-lg">{formatPercent(result.accuracy)}</b>
        <span className="text-xs text-muted-foreground">
          {result.correct}/{result.total} câu
        </span>
      </p>
    </li>
  );
}
