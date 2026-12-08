// Practice on a YouTube lesson: video, the exercise for one line, and the transcript. All modes read the same lines.
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  X,
} from "lucide-react";
import type { ListeningAttemptRequest, ListeningLessonProgress } from "@/api/listening.api";
import { Ruby } from "@/components/kanji-map/Ruby";
import { Button } from "@/components/ui/button";
import {
  useListeningProgressQuery,
  useSubmitListeningMutation,
} from "@/hooks/queries/listening.queries";
import { useYouTubePlayer } from "@/hooks/use-youtube-player";
import { formatTime, RATES } from "@/lib/audio/engine";
import { toAnswers, type Submitted } from "@/lib/listening/session";
import type { Difficulty, VideoLesson } from "@/lib/listening/types";
import { lineAt, segmentQuestionId, tokensOf } from "@/lib/listening/video";
import { Dots, SentenceCard } from "./SentenceCard";

type Mode = "dictation" | "fill";
type Status = "correct" | "review" | undefined;

const LEVELS: { id: Difficulty; label: string }[] = [
  { id: "EASY", label: "Dễ" },
  { id: "MEDIUM", label: "Thường" },
  { id: "HARD", label: "Khó" },
];

function Chip({
  on,
  onClick,
  children,
  disabled,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="ref-chip !min-h-11 !px-3 gap-1.5 disabled:opacity-50"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function VideoWorkspace({ lesson }: { lesson: VideoLesson }) {
  const video = useYouTubePlayer(lesson.youtubeVideoId, lesson.lines);
  const progress = useListeningProgressQuery();
  const submit = useSubmitListeningMutation();

  const [difficulty, setDifficulty] = useState<Difficulty>("MEDIUM");
  // Progress is kept per mode: the whole sentence (hard) or the missing words (easy, medium).
  const mode: Mode = difficulty === "HARD" ? "dictation" : "fill";
  const [strict, setStrict] = useState(false);
  const [selected, setSelected] = useState(0);
  const [round, setRound] = useState(0);
  /** Results of this visit and lines opened with "Show answer", both keyed by question id. */
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [tries, setTries] = useState(0);
  /** The card that was just checked, so only it offers a retry. */
  const [checked, setChecked] = useState("");
  const [unsaved, setUnsaved] = useState<ListeningAttemptRequest[]>([]);
  const [show, setShow] = useState({ furigana: true, vi: false });
  const [hideTranscript, setHideTranscript] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const since = useRef(Date.now());
  const replays = useRef(0);

  const line = lesson.lines[selected];
  const speaking = lineAt(lesson.lines, video.time);
  const record: ListeningLessonProgress | undefined = progress.data?.lessons.find(
    (r) => r.lessonId === lesson.id,
  );

  const idOf = (i: number) => segmentQuestionId(lesson.id, mode, lesson.lines[i].id);
  const statusOf = (i: number): Status => {
    const id = idOf(i);
    const ok =
      results[id] ??
      (record?.correct.includes(id) ? true : record?.mistakes.includes(id) ? false : undefined);
    return ok === undefined ? undefined : ok ? "correct" : "review";
  };
  /** Japanese stays hidden until answered in this visit or asked for. */
  const visible = (i: number) => idOf(i) in results || revealed.has(idOf(i));
  const done = lesson.lines.filter((_, i) => statusOf(i)).length;
  const right = lesson.lines.filter((_, i) => statusOf(i) === "correct").length;

  const open = (i: number) => {
    if (i === selected) return;
    setSelected(i);
    setRound((r) => r + 1);
    since.current = Date.now();
    replays.current = 0;
  };
  const playLine = (i: number) => {
    open(i);
    replays.current++;
    video.playRange(lesson.lines[i]);
  };

  const next = () => playLine(selected + 1);
  /** The toolbar button resumes inside the current line, else plays that line again. */
  const toggle = () => {
    const inside = video.time >= line.start && video.time < line.end - 0.3;
    if (video.playing || inside) video.toggle();
    else playLine(selected);
  };

  // R replays the line. While typing, R is a romaji letter, so there it takes Alt+R.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyR" || e.ctrlKey || e.metaKey || e.repeat || e.isComposing) return;
      const typing = e.target instanceof Element && e.target.closest("input, textarea, select");
      if (typing && !e.altKey) return;
      e.preventDefault();
      playLine(selected);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const send = (payload: ListeningAttemptRequest) =>
    submit.mutate(payload, {
      onSuccess: () =>
        setUnsaved((all) => all.filter((p) => p.clientAttemptId !== payload.clientAttemptId)),
      onError: () =>
        setUnsaved((all) => [
          ...all.filter((p) => p.clientAttemptId !== payload.clientAttemptId),
          payload,
        ]),
    });

  const card = `${difficulty}:${strict}:${line.id}:${round}`;
  const finished = checked === card || revealed.has(idOf(selected));
  const retry = () => {
    setRevealed((all) => new Set([...all].filter((id) => id !== idOf(selected))));
    setRound((r) => r + 1);
    setChecked("");
  };

  const onSubmit = (result: Submitted) => {
    setChecked(card);
    const id = idOf(selected);
    setResults((all) => ({ ...all, [id]: result.correct }));
    setTries((n) => n + 1);
    const [answer] = toAnswers(
      lesson,
      {
        id: `${mode}.${line.id}`,
        type: "dictation",
        line: selected,
        difficulty,
        hint: "",
        explain: "",
      },
      [result],
      difficulty,
      Math.max(0, replays.current - 1),
    );
    send({
      clientAttemptId: crypto.randomUUID(),
      lessonId: lesson.id,
      level: lesson.level,
      mode: "SEGMENT",
      durationSeconds: Math.min(14400, Math.round((Date.now() - since.current) / 1000)),
      answers: [{ ...answer, type: mode }],
    });
    since.current = Date.now();
    replays.current = 0;
  };

  const last = selected === lesson.lines.length - 1;
  const percent = Math.round((right / lesson.lines.length) * 100);
  const icon = "h-11 w-11 shrink-0";

  return (
    <div className="@container mx-auto max-w-7xl space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-64">
          <nav aria-label="Đường dẫn" className="text-sm text-muted-foreground">
            <Link to="/app/listening" className="studio-link">
              Luyện nghe
            </Link>{" "}
            › {lesson.topic}
          </nav>
          <h1 className="studio-head text-2xl">{lesson.title}</h1>
          <p className="text-sm text-muted-foreground">{lesson.context}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11 rounded-full"
          aria-pressed={hideTranscript}
          onClick={() => setHideTranscript(!hideTranscript)}
        >
          <EyeOff className="mr-2 h-4 w-4" />
          {hideTranscript ? "Hiện lời thoại" : "Ẩn lời thoại"}
        </Button>
      </header>

      <div
        className={`grid items-start gap-4 @2xl:grid-cols-2 ${
          hideTranscript ? "@5xl:grid-cols-[1.15fr_1.2fr]" : "@5xl:grid-cols-[1.15fr_1.2fr_1fr]"
        }`}
      >
        <section aria-label="Video" className="ref-card min-w-0 space-y-3 p-3">
          <p className="ref-chip !min-h-0 tabular-nums">{formatTime(video.time)}</p>
          <div ref={video.host} className="aspect-video overflow-hidden rounded-2xl bg-muted" />
          {video.error && (
            <p role="alert" className="studio-note text-sm">
              {video.error} Bạn vẫn xem được lời thoại.
            </p>
          )}
          <p className="text-xs font-bold uppercase text-muted-foreground">Điều khiển</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="h-12 rounded-full"
              disabled={!video.ready}
              onClick={toggle}
            >
              {video.playing ? (
                <Pause className="mr-2 h-4 w-4" />
              ) : (
                <Play className="mr-2 h-4 w-4" />
              )}
              {video.playing ? "Tạm dừng" : "Bắt đầu"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-12 rounded-full"
              disabled={!video.ready}
              onClick={() => playLine(selected)}
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Nghe lại câu
              <kbd className="ml-2 rounded border border-border px-1.5 text-xs">R</kbd>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Phím R: nghe lại câu. Khi đang gõ trong ô: Alt + R.
          </p>
        </section>

        <section aria-label="Bài tập" className="ref-card min-w-0 space-y-4 p-4">
          <div role="group" aria-label="Độ khó" className="flex flex-wrap justify-center gap-1.5">
            {LEVELS.map((l) => (
              <Chip key={l.id} on={difficulty === l.id} onClick={() => setDifficulty(l.id)}>
                {l.label}
              </Chip>
            ))}
            {difficulty === "HARD" && (
              <Chip on={strict} onClick={() => setStrict(!strict)}>
                Chấm chặt (phân biệt katakana)
              </Chip>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-border bg-sheet p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={icon}
              aria-label="Câu trước"
              disabled={selected === 0}
              onClick={() => open(selected - 1)}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={icon}
              aria-label="Nghe lại câu này"
              disabled={!video.ready}
              onClick={() => playLine(selected)}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={icon}
              aria-label={video.playing ? "Tạm dừng" : "Phát tiếp"}
              disabled={!video.ready}
              onClick={toggle}
            >
              {video.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={icon}
              aria-label="Câu sau"
              disabled={last}
              onClick={() => open(selected + 1)}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
            <Button
              type="button"
              variant={video.repeat ? "default" : "ghost"}
              size="icon"
              className={`${icon} ml-auto`}
              aria-label="Lặp câu"
              aria-pressed={video.repeat}
              disabled={!video.ready}
              onClick={() => video.setRepeat(!video.repeat)}
            >
              <Repeat className="h-4 w-4" />
            </Button>
            <select
              aria-label="Tốc độ phát"
              className="h-11 rounded-xl bg-transparent px-2 text-sm font-bold"
              value={video.rate}
              disabled={!video.ready}
              onChange={(e) => video.setRate(Number(e.target.value))}
            >
              {RATES.map((r) => (
                <option key={r} value={r}>
                  {r}x
                </option>
              ))}
            </select>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Câu {selected + 1}/{lesson.lines.length} · {lesson.speakers[line.speaker]} ·{" "}
            {formatTime(line.start)}–{formatTime(line.end)}
          </p>

          {/* A new key empties the card: other line, level or a retry. */}
          <SentenceCard
            key={card}
            line={line}
            level={difficulty}
            foldKana={!strict}
            furigana={show.furigana}
            showAll={revealed.has(idOf(selected))}
            onSubmit={onSubmit}
          />

          {finished && !last && (
            // Focused so that Enter moves on after checking.
            <Button type="button" autoFocus className="h-12 w-full rounded-full" onClick={next}>
              Tiếp theo <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-12 flex-1 rounded-full"
              onClick={retry}
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Làm lại câu
            </Button>
            {!finished && (
              <Button
                type="button"
                variant="outline"
                className="h-12 flex-1 rounded-full"
                onClick={() => setRevealed((all) => new Set(all).add(idOf(selected)))}
              >
                <Eye className="mr-2 h-4 w-4" /> Hiện tất cả từ
              </Button>
            )}
          </div>

          {unsaved.length > 0 && (
            <div role="alert" className="studio-note flex flex-wrap items-center gap-2 text-sm">
              <span className="flex-1">Chưa lưu được {unsaved.length} câu trả lời.</span>
              <Button type="button" variant="outline" onClick={() => unsaved.forEach(send)}>
                Lưu lại
              </Button>
            </div>
          )}
          <p className="text-center text-xs text-muted-foreground">
            Đã làm {done} · đúng {right} · cần ôn {done - right} · {tries} lượt trả lời lần này
          </p>
        </section>

        {!hideTranscript && (
          <section
            aria-label="Hội thoại"
            className="ref-card min-w-0 p-4 @2xl:col-span-2 @5xl:col-span-1"
          >
            <h2>
              {/* Collapsible below three columns; always open in the third column. */}
              <button
                type="button"
                className="flex min-h-11 w-full items-center gap-2 font-bold uppercase tracking-wide @5xl:pointer-events-none"
                aria-expanded={transcriptOpen}
                onClick={() => setTranscriptOpen(!transcriptOpen)}
              >
                Lời thoại
                <span className="ref-chip !min-h-0 ml-auto text-xs">{percent}%</span>
                <ChevronRight
                  aria-hidden
                  className={`h-5 w-5 @5xl:hidden ${transcriptOpen ? "rotate-90" : ""}`}
                />
              </button>
            </h2>
            <div
              role="progressbar"
              aria-label="Số câu đã đúng"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
            </div>
            <div className={`${transcriptOpen ? "block" : "hidden"} @5xl:block`}>
              <div role="group" aria-label="Hiển thị" className="my-3 flex flex-wrap gap-1.5">
                <Chip
                  on={show.furigana}
                  onClick={() => setShow({ ...show, furigana: !show.furigana })}
                >
                  Furigana
                </Chip>
                <Chip on={show.vi} onClick={() => setShow({ ...show, vi: !show.vi })}>
                  Tiếng Việt
                </Chip>
              </div>
              <ol className="max-h-[65vh] space-y-2 overflow-y-auto">
                {lesson.lines.map((l, i) => {
                  const status = statusOf(i);
                  return (
                    <li key={l.id}>
                      <button
                        type="button"
                        aria-current={selected === i ? "true" : undefined}
                        className={`w-full rounded-2xl border-2 p-3 text-left ${
                          speaking === i ? "bg-primary-soft" : "bg-sheet"
                        } ${selected === i ? "border-primary" : "border-border"}`}
                        onClick={() => playLine(i)}
                      >
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          <b className="ref-chip !min-h-0">#{i + 1}</b>
                          <span className="ml-auto tabular-nums">{formatTime(l.start)}</span>
                          {status === "correct" && (
                            <Check aria-label="Đã đúng" className="h-4 w-4 text-primary" />
                          )}
                          {status === "review" && (
                            <X aria-label="Cần ôn" className="h-4 w-4 text-seal-ink" />
                          )}
                        </span>
                        <span lang="ja" className="mt-2 flex flex-wrap items-end gap-1.5">
                          {tokensOf(l).map((t, j) =>
                            !t.word ? (
                              <span key={j}>{t.text}</span>
                            ) : visible(i) ? (
                              <span
                                key={j}
                                className="inline-block rounded-xl border border-border bg-sheet px-2.5 py-1"
                              >
                                {show.furigana ? <Ruby segments={t.ruby} /> : t.text}
                              </span>
                            ) : (
                              <Dots key={j} token={t} />
                            ),
                          )}
                        </span>
                        {show.vi && (
                          <span className="mt-1 block text-sm text-muted-foreground">
                            {l.meaningVi}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
              {lesson.draft && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Hội thoại và bản dịch là bản nháp, chưa được người bản ngữ duyệt.
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
