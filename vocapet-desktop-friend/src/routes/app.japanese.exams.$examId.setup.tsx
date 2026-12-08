import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Puzzle, Star, Trophy } from "lucide-react";
import { SectionSelector } from "@/components/exam/SectionSelector";
import { ExamHero, SampleNotice, StartButton } from "@/components/exam/shared";
import { ErrorBlock, LoadingBlock } from "@/components/tango/shared";
import { useExamQuery } from "@/hooks/queries/exam.queries";
import { useMyAttempts } from "@/hooks/stores/exam.store";
import { examName, SECTION_META } from "@/lib/exam/labels";
import { fullScope, itemsOf, minutesFor } from "@/lib/exam/session";
import type { Exam, ScopePart } from "@/types/exam";

export const Route = createFileRoute("/app/japanese/exams/$examId/setup")({
  component: ExamSetupPage,
});

function ExamSetupPage() {
  const { examId } = Route.useParams();
  const exam = useExamQuery(examId);
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link to="/app/japanese/exams" className="ref-chip !min-h-11 gap-2">
        <ArrowLeft aria-hidden className="h-4 w-4" /> Quay lại danh sách đề
      </Link>
      {exam.isPending ? (
        <LoadingBlock rows={3} label="Đang tải đề thi" />
      ) : exam.isError ? (
        <ErrorBlock error={exam.error} onRetry={() => exam.refetch()} />
      ) : (
        <ExamSetup key={examId} exam={exam.data} />
      )}
    </div>
  );
}

function ExamSetup({ exam }: { exam: Exam }) {
  const [part, setPart] = useState<ScopePart | null>(null);
  const { attempts } = useMyAttempts();
  const open = attempts.filter((a) => a.examId === exam.id && a.submittedAt === null);
  const openMock = open.find((a) => a.mode === "mock");
  const openPractice = open.find((a) => a.mode === "practice");
  const scope = part && part.groups.length ? [part] : [];
  const picked = itemsOf(exam, scope).length;

  const resume = (attemptId: string, label: string, className: string) => (
    <Link
      to="/app/japanese/exams/$examId/attempt/$attemptId"
      params={{ examId: exam.id, attemptId }}
      className={className}
    >
      {label} <ArrowRight aria-hidden className="h-4 w-4" />
    </Link>
  );

  return (
    <>
      <ExamHero pose="sit" scene="plan">
        <p className="studio-kicker">{examName(exam)}</p>
        <h1 className="studio-head mt-1 text-3xl sm:text-4xl">Chọn hình thức làm bài</h1>
        <p className="mt-2 text-muted-foreground">
          Bạn có thể thi toàn bộ đề hoặc luyện tập từng phần.
        </p>
      </ExamHero>

      {exam.sample && <SampleNotice />}

      <div className="grid items-start gap-5 lg:grid-cols-[2fr_3fr]">
        <section
          aria-labelledby="full-title"
          className="ref-card relative flex flex-col items-center gap-4 !border-2 !border-primary !bg-primary-soft p-6 pt-8 text-center"
        >
          <p className="absolute -top-3 right-4 flex items-center gap-1 rounded-full bg-butter px-3 py-1 text-xs font-bold">
            <Star aria-hidden className="h-3.5 w-3.5 fill-current" /> Đề xuất
          </p>
          <Trophy aria-hidden className="h-14 w-14 text-ochre" />
          <h2 id="full-title" className="studio-head text-2xl">
            Thi toàn bộ đề
          </h2>
          <p className="max-w-xs">Hoàn thành toàn bộ các phần như một kỳ thi JLPT thực tế.</p>
          <ul className="flex flex-wrap justify-center gap-x-3 text-sm text-muted-foreground">
            {exam.sections.map((s) => (
              <li key={s.id} lang="ja">
                {SECTION_META[s.id].ja}
              </li>
            ))}
          </ul>
          <p className="font-semibold tabular-nums">
            {itemsOf(exam).length} câu · {minutesFor(exam)} phút
          </p>
          <p className="text-sm text-muted-foreground">
            Không xem đáp án khi đang thi. Đồng hồ vẫn chạy nếu bạn rời trang.
          </p>
          {openMock &&
            resume(openMock.id, "Tiếp tục bài đang thi", "studio-btn w-full !rounded-full")}
          <StartButton
            exam={exam}
            mode="mock"
            scope={fullScope(exam)}
            className={`studio-btn w-full !rounded-full ${openMock ? "studio-btn-quiet" : ""}`}
          >
            {openMock ? "Thi lại từ đầu" : "Bắt đầu thi"}
            {!openMock && <ArrowRight aria-hidden className="h-4 w-4" />}
          </StartButton>
        </section>

        <section aria-labelledby="part-title" className="ref-card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <Puzzle aria-hidden className="h-10 w-10 shrink-0 fill-current text-sky-ink" />
            <div>
              <h2 id="part-title" className="studio-head text-2xl">
                Luyện tập từng phần
              </h2>
              <p className="text-sm text-muted-foreground">
                Được tạm dừng và xem đáp án sau mỗi nhóm 問題.
              </p>
            </div>
          </div>
          <SectionSelector sections={exam.sections} value={part} onChange={setPart} />
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
            <p aria-live="polite" className="mr-auto text-sm tabular-nums text-muted-foreground">
              {picked
                ? `Đã chọn ${picked} câu · ${minutesFor(exam, scope)} phút`
                : "Chưa chọn câu nào"}
            </p>
            {openPractice &&
              resume(
                openPractice.id,
                "Tiếp tục phần đang luyện",
                "studio-btn studio-btn-quiet !rounded-full",
              )}
            <StartButton
              exam={exam}
              mode="practice"
              scope={scope}
              disabled={!picked}
              className="studio-btn !rounded-full"
            >
              Bắt đầu luyện tập
            </StartButton>
          </div>
        </section>
      </div>
    </>
  );
}
