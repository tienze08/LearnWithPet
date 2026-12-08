import type { ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Cat, type CatPose } from "@/components/ref/Cat";
import { Landscape, type LandscapeVariant } from "@/components/ref/Landscape";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/tango/shared";
import { useExamQuery } from "@/hooks/queries/exam.queries";
import { useExamStore, useMyAttempts } from "@/hooks/stores/exam.store";
import { minutesFor } from "@/lib/exam/session";
import type { Attempt, Exam, ExamMode, ScopePart } from "@/types/exam";

export function SampleNotice() {
  return (
    <p className="studio-note text-sm">
      <b>Dữ liệu mẫu.</b> Câu hỏi và đáp án là nội dung giữ chỗ, không phải đề JLPT thật. Bài làm
      chỉ lưu trên trình duyệt này.
    </p>
  );
}

/** The illustrated header the exam pages share: VocaPet scenery with the mascot beside the title. */
export function ExamHero({
  children,
  pose,
  scene,
  aside,
}: {
  children: ReactNode;
  pose: CatPose;
  scene: LandscapeVariant;
  aside?: ReactNode;
}) {
  return (
    <header className="ref-card relative isolate overflow-hidden">
      <Landscape variant={scene} className="-z-10 opacity-80" />
      <div className="flex flex-wrap items-center gap-4 px-5 py-5 sm:flex-nowrap sm:gap-6 sm:px-8">
        <Cat pose={pose} className="max-h-36 w-24 shrink-0 object-contain sm:w-32" />
        {/* The basis makes the aside wrap below on phones instead of squeezing the title. */}
        <div className="min-w-0 flex-1 basis-40">{children}</div>
        {aside}
      </div>
    </header>
  );
}

/**
 * Starts an attempt and opens it. Asks first when that would throw away an unfinished attempt of the same
 * exam and mode.
 */
export function StartButton({
  exam,
  mode,
  scope,
  className,
  disabled,
  children,
}: {
  exam: Exam;
  mode: ExamMode;
  scope: ScopePart[];
  className?: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const start = useExamStore((s) => s.start);
  const { owner, attempts } = useMyAttempts();
  const unfinished = attempts.find(
    (a) => a.examId === exam.id && a.mode === mode && a.submittedAt === null,
  );

  const begin = () => {
    if (owner === undefined) return;
    const attemptId = start({
      examId: exam.id,
      owner,
      mode,
      scope,
      durationMs: minutesFor(exam, scope) * 60_000,
    });
    navigate({
      to: "/app/japanese/exams/$examId/attempt/$attemptId",
      params: { examId: exam.id, attemptId },
    });
  };

  const button = (
    <button
      type="button"
      className={className}
      disabled={disabled || owner === undefined}
      onClick={unfinished ? undefined : begin}
    >
      {children}
    </button>
  );
  if (!unfinished) return button;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Bỏ bài đang làm dở?</AlertDialogTitle>
          <AlertDialogDescription>
            {mode === "mock" ? "Bạn đang thi dở đề này." : "Bạn đang luyện dở một phần của đề này."}{" "}
            Bắt đầu lại sẽ xóa {Object.keys(unfinished.answers).length} câu đã trả lời.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Giữ bài cũ</AlertDialogCancel>
          <AlertDialogAction onClick={begin}>Bắt đầu lại</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Loads the exam and this user's attempt for the attempt and result pages, with their loading and error states. */
export function AttemptGate({
  examId,
  attemptId,
  children,
}: {
  examId: string;
  attemptId: string;
  children: (exam: Exam, attempt: Attempt) => ReactNode;
}) {
  const exam = useExamQuery(examId);
  const { attempts, me } = useMyAttempts();
  const attempt = attempts.find((a) => a.id === attemptId && a.examId === examId);
  const frame = (node: ReactNode) => <div className="mx-auto max-w-3xl p-6">{node}</div>;

  if (exam.isError) return frame(<ErrorBlock error={exam.error} onRetry={() => exam.refetch()} />);
  if (me.isError) return frame(<ErrorBlock error={me.error} onRetry={() => me.refetch()} />);
  if (exam.isPending || me.isPending) return frame(<LoadingBlock label="Đang tải bài thi" />);
  if (!attempt)
    return frame(
      <EmptyBlock title="Không tìm thấy bài làm">
        Bài làm được lưu trên trình duyệt đã dùng để thi.{" "}
        <a className="studio-link" href="/app/japanese/exams">
          Về danh sách đề
        </a>
      </EmptyBlock>,
    );
  return <>{children(exam.data, attempt)}</>;
}
