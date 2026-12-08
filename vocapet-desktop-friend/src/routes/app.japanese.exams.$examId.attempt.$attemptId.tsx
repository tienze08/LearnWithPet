import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Bookmark, LayoutGrid, Pause, Play, Send, X } from "lucide-react";
import { ExamTimer } from "@/components/exam/ExamTimer";
import { QuestionContent } from "@/components/exam/QuestionContent";
import { QuestionNavigator } from "@/components/exam/QuestionNavigator";
import { AttemptGate } from "@/components/exam/shared";
import { Cat } from "@/components/ref/Cat";
import { ProgressBar } from "@/components/tango/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useExamStore } from "@/hooks/stores/exam.store";
import { examName, SECTION_META } from "@/lib/exam/labels";
import { groupKey, itemsOf } from "@/lib/exam/session";
import type { Attempt, Exam } from "@/types/exam";

export const Route = createFileRoute("/app/japanese/exams/$examId/attempt/$attemptId")({
  component: AttemptPage,
});

function AttemptPage() {
  const { examId, attemptId } = Route.useParams();
  return (
    <AttemptGate examId={examId} attemptId={attemptId}>
      {(exam, attempt) =>
        attempt.submittedAt !== null ? (
          <Navigate
            to="/app/japanese/exams/$examId/result/$attemptId"
            params={{ examId, attemptId }}
            replace
          />
        ) : (
          <TakingExam key={attempt.id} exam={exam} attempt={attempt} />
        )
      }
    </AttemptGate>
  );
}

function TakingExam({ exam, attempt }: { exam: Exam; attempt: Attempt }) {
  const { answer, toggleFlag, goTo, reveal, setPaused, submit } = useExamStore.getState();
  const [confirming, setConfirming] = useState(false);
  const [listOpen, setListOpen] = useState(false);

  const items = itemsOf(exam, attempt.scope);
  const at = Math.min(attempt.current, items.length - 1);
  const item = items[at];
  const { id, mode } = attempt;
  const practice = mode === "practice";
  const paused = attempt.resumedAt === null;
  const flagged = attempt.flags.includes(item.key);
  const answered = items.filter((i) => attempt.answers[i.key] !== undefined).length;
  const last = at === items.length - 1;

  const group = groupKey(item.section, item.group.number);
  const revealed = attempt.revealed.includes(group);
  const groupDone = items
    .filter((i) => i.group === item.group)
    .every((i) => attempt.answers[i.key] !== undefined);

  const go = (index: number) => {
    goTo(id, index);
    setListOpen(false);
    window.scrollTo({ top: 0 });
  };
  // Time running out hands in a mock exam; practice just shows that the time is gone.
  const expire = useCallback(() => {
    if (!practice) submit(id);
  }, [practice, submit, id]);

  // 1–9 picks a choice, as elsewhere in the app. Arrow keys stay with the radio group.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const choice = Number(e.key) - 1;
      if (e.ctrlKey || e.metaKey || e.altKey || paused || confirming || listOpen) return;
      if (choice >= 0 && choice < item.question.choices.length) answer(id, item, choice);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, id, item, paused, confirming, listOpen]);

  const navigator = <QuestionNavigator items={items} attempt={attempt} onGo={go} />;
  const flagLabel = flagged ? "Bỏ đánh dấu" : "Đánh dấu xem lại";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-sheet/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
          <Link
            to="/app/japanese/exams"
            aria-label="Thoát, bài làm được lưu lại"
            title="Thoát, bài làm được lưu lại"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-primary-soft"
          >
            <X aria-hidden className="h-5 w-5" />
          </Link>
          <Cat pose="face" className="hidden w-9 rounded-xl bg-primary-soft sm:block" />
          <div className="hidden min-w-0 md:block">
            <h1 className="truncate text-sm font-bold">
              {examName(exam)}
              <span className="ml-2 font-normal text-muted-foreground">
                {practice ? "Luyện tập" : "Thi thử"}
                {exam.sample && " · dữ liệu mẫu"}
              </span>
            </h1>
            <p className="truncate text-sm text-muted-foreground">
              Phần: <span lang="ja">{SECTION_META[item.section].ja}</span>
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <ExamTimer attempt={attempt} onExpire={expire} />
            {practice && (
              <button
                type="button"
                className="grid h-11 w-11 place-items-center rounded-full border border-border hover:bg-primary-soft"
                aria-label={paused ? "Tiếp tục làm bài" : "Tạm dừng"}
                onClick={() => setPaused(id, !paused)}
              >
                {paused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
              </button>
            )}
            <button
              type="button"
              className="studio-btn !rounded-full"
              onClick={() => setConfirming(true)}
            >
              <Send aria-hidden className="h-4 w-4" /> Nộp bài
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-3 py-4 sm:px-6">
        <p className="text-sm text-muted-foreground md:hidden">
          {examName(exam)} · <span lang="ja">{SECTION_META[item.section].ja}</span>
        </p>
        <div className="flex items-center gap-4">
          <p aria-live="polite" className="shrink-0 text-sm font-bold tabular-nums">
            Câu {at + 1} / {items.length}
          </p>
          <ProgressBar value={(answered / items.length) * 100} label="Số câu đã trả lời" />
          <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
            <span className="hidden sm:inline">Đã trả lời </span>
            {answered}/{items.length}
          </p>
          <span className="shrink-0 text-sm font-semibold md:hidden">
            <span lang="ja">問題{item.group.number}</span>
          </span>
        </div>

        {paused ? (
          <div className="ref-card flex flex-col items-center gap-3 p-10 text-center">
            <Cat pose="sleep" className="w-40" />
            <p className="studio-head text-2xl">Đang tạm dừng</p>
            <p className="text-muted-foreground">Đồng hồ đã dừng. Câu trả lời vẫn được giữ.</p>
            <button
              type="button"
              className="studio-btn !rounded-full"
              onClick={() => setPaused(id, false)}
            >
              <Play aria-hidden className="h-4 w-4" /> Tiếp tục làm bài
            </button>
          </div>
        ) : (
          <div className="grid items-start gap-4 md:grid-cols-[15rem_1fr] lg:grid-cols-[18rem_1fr]">
            <aside className="ref-card sticky top-20 hidden max-h-[calc(100vh-8.75rem)] flex-col p-4 md:flex">
              {navigator}
            </aside>

            <main className="min-w-0 space-y-3">
              <article className="ref-card !bg-sheet p-4 sm:p-6">
                <QuestionContent
                  item={item}
                  chosen={attempt.answers[item.key]}
                  showAnswer={revealed}
                  onChoose={(choice) => answer(id, item, choice)}
                  action={
                    <button
                      type="button"
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${
                        flagged ? "bg-butter" : "hover:bg-primary-soft"
                      }`}
                      aria-pressed={flagged}
                      aria-label="Đánh dấu xem lại"
                      title={flagLabel}
                      onClick={() => toggleFlag(id, item.key)}
                    >
                      <Bookmark className={`h-5 w-5 ${flagged ? "fill-current" : ""}`} />
                    </button>
                  }
                />
                {practice && groupDone && !revealed && (
                  <button
                    type="button"
                    className="studio-btn studio-btn-quiet mt-4 !rounded-full !border-border"
                    onClick={() => reveal(id, group)}
                  >
                    Xem đáp án nhóm <span lang="ja">問題{item.group.number}</span>
                  </button>
                )}
                {revealed && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Đã xem đáp án: nhóm này không đổi câu trả lời được nữa.
                  </p>
                )}
              </article>

              <div className="sticky bottom-0 z-10 -mx-3 flex items-center gap-2 border-t border-border bg-background/95 px-3 py-3 sm:mx-0 sm:rounded-2xl sm:border">
                <button
                  type="button"
                  className="studio-btn studio-btn-quiet !rounded-full !border-border !px-3 sm:!px-5"
                  disabled={at === 0}
                  aria-label="Câu trước"
                  onClick={() => go(at - 1)}
                >
                  <ArrowLeft aria-hidden className="h-4 w-4" />
                  <span className="hidden sm:inline">Câu trước</span>
                </button>
                <span className="md:hidden">
                  <button
                    type="button"
                    className="studio-btn studio-btn-quiet !rounded-full !px-3"
                    onClick={() => setListOpen(true)}
                  >
                    <LayoutGrid aria-hidden className="h-4 w-4" /> Danh sách
                  </button>
                </span>
                <button
                  type="button"
                  className="studio-btn studio-btn-quiet mx-auto !rounded-full !px-3"
                  aria-pressed={flagged}
                  aria-label={flagLabel}
                  onClick={() => toggleFlag(id, item.key)}
                >
                  <Bookmark aria-hidden className={`h-4 w-4 ${flagged ? "fill-current" : ""}`} />
                  <span className="hidden lg:inline">{flagLabel}</span>
                </button>
                {last ? (
                  <button
                    type="button"
                    className="studio-btn !rounded-full"
                    onClick={() => setConfirming(true)}
                  >
                    Nộp bài <Send aria-hidden className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="studio-btn !rounded-full"
                    onClick={() => go(at + 1)}
                  >
                    <span>
                      Câu tiếp<span className="hidden sm:inline"> theo</span>
                    </span>
                    <ArrowRight aria-hidden className="h-4 w-4" />
                  </button>
                )}
              </div>
            </main>
          </div>
        )}
      </div>

      <Sheet open={listOpen} onOpenChange={setListOpen}>
        <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto rounded-t-3xl">
          <SheetTitle className="sr-only">Danh sách câu hỏi</SheetTitle>
          <SheetDescription className="sr-only">Chọn một câu để chuyển tới.</SheetDescription>
          {navigator}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nộp bài?</AlertDialogTitle>
            <AlertDialogDescription>
              Đã trả lời {answered}/{items.length} câu
              {answered < items.length && `, còn ${items.length - answered} câu chưa làm`}
              {attempt.flags.length > 0 && `, ${attempt.flags.length} câu đang đánh dấu`}. Sau khi
              nộp, bạn không sửa được câu trả lời.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Làm tiếp</AlertDialogCancel>
            <AlertDialogAction onClick={() => submit(id)}>Nộp bài</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
