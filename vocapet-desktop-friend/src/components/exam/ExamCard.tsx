import { Link } from "@tanstack/react-router";
import { CalendarDays, ChevronRight } from "lucide-react";
import { examName } from "@/lib/exam/labels";
import { itemsOf, minutesFor, score } from "@/lib/exam/session";
import type { Attempt, Exam } from "@/types/exam";

/** One exam in the library. `attempts` are this user's, newest first. */
export function ExamCard({ exam, attempts }: { exam: Exam; attempts: Attempt[] }) {
  const open = attempts.find((a) => a.submittedAt === null);
  // "Done" and the latest score count full exams only; practising one 問題 does not finish an exam.
  const done = attempts
    .filter((a) => a.mode === "mock" && a.submittedAt !== null)
    .sort((a, b) => b.submittedAt! - a.submittedAt!)[0];
  const latest = done && score(itemsOf(exam, done.scope), done.answers);
  const status = open ? "Đang làm" : done ? "Đã hoàn thành" : "Chưa làm";
  const name = examName(exam);

  return (
    <li className="ref-card relative flex flex-wrap items-center gap-x-4 gap-y-3 p-4 transition-[transform,border-color] duration-150 hover:-translate-y-px hover:!border-primary focus-within:!border-primary">
      <span
        aria-hidden
        className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"
      >
        <CalendarDays className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 basis-44">
        <h2 className="text-lg font-bold tabular-nums">
          {/* The stretched link makes the whole card open the setup page. */}
          <Link
            to="/app/japanese/exams/$examId/setup"
            params={{ examId: exam.id }}
            className="after:absolute after:inset-0 after:rounded-[inherit]"
          >
            {name}
          </Link>
        </h2>
        <p className="text-sm text-muted-foreground">
          {itemsOf(exam).length} câu · {minutesFor(exam)} phút
        </p>
      </div>
      <span
        className={`rounded-full px-3 py-1 text-xs font-semibold ${
          open
            ? "bg-butter text-foreground"
            : done
              ? "bg-primary-soft text-primary"
              : "bg-muted text-muted-foreground"
        }`}
      >
        {status}
      </span>
      <div className="w-32 text-sm">
        {latest && (
          <Link
            to="/app/japanese/exams/$examId/result/$attemptId"
            params={{ examId: exam.id, attemptId: done.id }}
            className="relative z-10 block rounded-lg px-2 py-1 hover:bg-primary-soft"
            aria-label={`Kết quả gần nhất của ${name}: đúng ${latest.correct} trên ${latest.total}`}
          >
            <span className="block text-xs text-muted-foreground">Đúng gần nhất</span>
            <span className="tabular-nums">
              <b className="text-xl text-primary">{latest.correct}</b> / {latest.total}
            </span>
          </Link>
        )}
      </div>
      {open ? (
        <Link
          to="/app/japanese/exams/$examId/attempt/$attemptId"
          params={{ examId: exam.id, attemptId: open.id }}
          className="studio-btn relative z-10 w-36 !rounded-full"
        >
          Tiếp tục
        </Link>
      ) : (
        <Link
          to="/app/japanese/exams/$examId/setup"
          params={{ examId: exam.id }}
          tabIndex={-1}
          aria-hidden
          className="studio-btn studio-btn-quiet relative z-10 w-36 !rounded-full"
        >
          Bắt đầu thi
        </Link>
      )}
      <ChevronRight aria-hidden className="hidden h-5 w-5 text-muted-foreground sm:block" />
    </li>
  );
}
