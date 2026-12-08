import { useEffect, useState } from "react";
import { Bot, ScanSearch } from "lucide-react";
import { useUsage } from "@/lib/exam/aiUsage";
import { averageConfidence, LOW_CONFIDENCE, POOR_PAGE } from "@/lib/exam/localOcr";
import { editLine, type Engine, type Scan } from "@/lib/exam/pageReader";

const btn =
  "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-semibold disabled:opacity-60";

/** Seconds left until `at`, ticking; 0 once it has passed or when there is no time. */
function useSecondsUntil(at?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!at || at <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [at]);
  return at ? Math.max(0, Math.ceil((at - now) / 1000)) : 0;
}

/** 52992 -> "14 giờ 43 phút"; short waits stay in seconds. */
const duration = (seconds: number) => {
  if (seconds < 60) return `${seconds} giây`;
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} phút`;
  return `${Math.floor(seconds / 3600)} giờ ${Math.ceil((seconds % 3600) / 60)} phút`;
};

function Failure({ scan, onRead }: { scan: Scan; onRead: (engine: Engine) => void }) {
  const error = scan.error!;
  // A quota does not come back with a short wait, so only a rate limit locks the button; a quota just says when
  // Google refreshes it (the learner may have changed the key, so asking again stays possible).
  const quota = error.kind === "QUOTA";
  const wait = useSecondsUntil(quota ? undefined : error.retryAt);
  return (
    <p role="alert">
      {error.message.replace(/[.\s]+$/, "")}.{" "}
      <button
        type="button"
        disabled={wait > 0 || !!scan.busy}
        className="font-semibold underline disabled:no-underline disabled:opacity-60"
        onClick={() => onRead(error.engine)}
      >
        {wait > 0 ? `Thử lại sau ${wait} giây` : "Thử lại"}
      </button>{" "}
      {quota &&
        error.retryAt &&
        `Google báo hạn mức làm mới sau khoảng ${duration(Math.round((error.retryAt - Date.now()) / 1000))}. `}
      {error.engine === "ai" && "Nhận diện trên máy vẫn dùng được. "}Bạn vẫn đọc và làm bài bình
      thường.
    </p>
  );
}

function Corrections({ scan }: { scan: Scan }) {
  const doubtful = (scan.text?.lines ?? [])
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.confidence !== undefined && line.confidence < LOW_CONFIDENCE);
  if (!doubtful.length) return null;
  return (
    <details className="rounded-lg border border-border bg-sheet px-2 py-1">
      <summary className="cursor-pointer font-semibold">
        {doubtful.length} dòng có thể bị đọc sai, bấm để sửa tay
      </summary>
      <ul className="mt-1 space-y-1">
        {doubtful.map(({ line, index }) => (
          <li key={`${index}-${line.text}`}>
            <input
              lang="ja"
              defaultValue={line.text}
              aria-label={`Sửa dòng ${index + 1}`}
              onBlur={(e) => editLine(scan.key, index, e.target.value)}
              className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
            />
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Nothing here reads a page by itself. Every button is a decision of the learner; the numbers below say what this
 * session has spent. The server cannot tell how much quota is left, so none is shown.
 */
export function ScanControls({
  passage,
  others,
  onRead,
}: {
  passage: Scan[];
  others: Scan[];
  onRead: (scans: Scan[], engine: Engine) => void;
}) {
  const usage = useUsage();
  const all = [...passage, ...others];
  const withText = all.filter((s) => s.text);
  const busy = all.some((s) => s.busy);
  const passageDone = passage.length > 0 && passage.every((s) => s.text);
  const ready = withText.some((s) => s.text!.lines.length);
  const empty = withText.length > 0 && !ready;

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {passage.length > 0 && (
          <button
            type="button"
            disabled={busy || passageDone}
            onClick={() => onRead(passage, "local")}
            className={`${btn} border-primary bg-primary text-primary-foreground`}
          >
            <ScanSearch aria-hidden className="h-4 w-4" />
            {passageDone ? "Đã phân tích bài đọc" : "Phân tích từ vựng"}
          </button>
        )}
        {withText.some((s) => s.text!.engine === "local") && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onRead(
                withText.filter((s) => s.text!.engine === "local"),
                "ai",
              )
            }
            className={`${btn} border-border bg-sheet text-foreground`}
            title="Dùng AI (Gemini) để đọc chính xác hơn. Tốn lượt AI."
          >
            <Bot aria-hidden className="h-4 w-4" />
            Đọc lại bằng AI
          </button>
        )}
      </div>

      <div className="space-y-1 text-xs text-muted-foreground" aria-live="polite">
        {passage.length > 0 && !withText.length && !busy && (
          <p>Nhận diện chữ ngay trên máy bạn, không tốn lượt AI. Chỉ chạy khi bạn bấm.</p>
        )}
        {all.some((s) => s.busy === "local") && <p role="status">Đang nhận diện chữ trên máy…</p>}
        {all.some((s) => s.busy === "ai") && <p role="status">AI đang đọc ảnh, vui lòng chờ…</p>}
        {all.map(
          (s) =>
            s.error && !s.busy && <Failure key={s.key} scan={s} onRead={(e) => onRead([s], e)} />,
        )}
        {empty && !busy && <p>Không nhận diện được chữ trong ảnh này.</p>}
        {withText.map((s) => {
          const avg = averageConfidence(s.text!.lines);
          return (
            s.text!.engine === "local" &&
            s.text!.lines.length > 0 &&
            avg < POOR_PAGE && (
              <p key={s.key}>
                Ảnh này khó đọc với nhận diện trên máy (độ tin cậy {Math.round(avg)}%). Có thể bấm
                “Đọc lại bằng AI”, hoặc sửa tay các dòng sai.
              </p>
            )
          );
        })}
        {withText.map((s) => (
          <Corrections key={s.key} scan={s} />
        ))}
        {ready && (
          <>
            <p>Bôi đen chữ trên ảnh hoặc chạm vào một từ để tra nghĩa.</p>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                <span
                  aria-hidden
                  className="mr-1 inline-block h-3 w-5 rounded-sm bg-yellow-300 align-middle"
                />
                Vàng = Đã có trong Flashcards
              </span>
              <span>Không tô = Chưa lưu</span>
              <span>
                <span
                  aria-hidden
                  className="mr-1 inline-block h-3 w-5 rounded-sm border-b-2 border-dashed border-amber-600 bg-yellow-200/60 align-middle"
                />
                Gạch đứt = Cần xác nhận
              </span>
            </p>
          </>
        )}
      </div>

      {others.length > 0 && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Đọc chữ trong ảnh đề / hướng dẫn (tùy chọn)</summary>
          <ul className="mt-1 space-y-1">
            {others.map((s) => (
              <li key={s.key} className="flex flex-wrap items-center gap-2">
                <span>{s.image.alt}</span>
                <button
                  type="button"
                  disabled={!!s.busy || !!s.text}
                  onClick={() => onRead([s], "local")}
                  className="font-semibold underline disabled:no-underline disabled:opacity-60"
                >
                  {s.text ? "Đã đọc" : "Đọc ảnh này"}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p
        className="text-[11px] text-muted-foreground"
        title="Số liệu của phiên này trên trình duyệt. Hạn mức Gemini còn lại không hiển thị vì máy chủ không biết con số đáng tin."
      >
        Phiên này: AI đọc ảnh {usage.ai} lượt · trên máy {usage.local} · dùng lại cache{" "}
        {usage.cached}
        {usage.running > 0 && " · AI đang chạy"}
      </p>
    </div>
  );
}
