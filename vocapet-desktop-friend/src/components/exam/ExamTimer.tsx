import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { formatClock, remainingMs } from "@/lib/exam/session";
import type { Attempt } from "@/types/exam";

const WARN_MS = 5 * 60_000;

/** Countdown from the stored deadline, so a reload or a sleeping tab cannot stretch the time. */
export function ExamTimer({ attempt, onExpire }: { attempt: Attempt; onExpire: () => void }) {
  const [, tick] = useState(0);
  const left = remainingMs(attempt, Date.now());
  const running = attempt.resumedAt !== null;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (left === 0) onExpire();
  }, [left, onExpire]);

  const low = left <= WARN_MS;
  return (
    <p
      role="timer"
      aria-label="Thời gian còn lại"
      className={`flex items-center gap-2 text-lg font-bold tabular-nums sm:text-xl ${
        low ? "text-destructive" : ""
      }`}
    >
      <Clock aria-hidden className="h-5 w-5" />
      {formatClock(left)}
      <span aria-live="polite" className="sr-only">
        {left === 0 ? "Đã hết giờ" : low ? "Còn dưới 5 phút" : ""}
      </span>
      {left === 0 && <span className="text-sm">Hết giờ</span>}
    </p>
  );
}
