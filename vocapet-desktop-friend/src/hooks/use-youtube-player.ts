// The official YouTube IFrame Player API. Video time is the source of truth; YouTube captions are never read.
import { useCallback, useEffect, useRef, useState } from "react";

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  destroy(): void;
}
interface YTApi {
  Player: new (el: HTMLElement, options: object) => YTPlayer;
}
type YTWindow = Window & { YT?: YTApi; onYouTubeIframeAPIReady?: () => void };

let api: Promise<YTApi> | null = null;
function loadApi() {
  api ??= new Promise<YTApi>((resolve, reject) => {
    const w = window as YTWindow;
    if (w.YT?.Player) return resolve(w.YT);
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      script.remove();
      api = null; // let a retry load it again
      reject(new Error("load"));
    };
    document.head.append(script);
  });
  return api;
}

const ERRORS: Record<number, string> = {
  2: "Mã video không hợp lệ.",
  100: "Video đã bị xóa hoặc đặt ở chế độ riêng tư.",
  101: "Chủ video không cho phép nhúng vào trang khác.",
  150: "Chủ video không cho phép nhúng vào trang khác.",
};

interface Range {
  start: number;
  end: number;
}

/** `lines` are the sentences playback stops after, however it was started (including YouTube's own button). */
export function useYouTubePlayer(videoId: string, lines: Range[]) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  /** The segment being played; `armed` once the video is really inside it (seeking is asynchronous). */
  const target = useRef<(Range & { armed: boolean }) | null>(null);
  const repeatRef = useRef(false);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const rateRef = useRef(1);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [repeat, setRepeatState] = useState(false);
  const [rate, setRateState] = useState(1);

  useEffect(() => {
    let gone = false;
    let timer: number | undefined;
    // YouTube replaces the element it is given, so hand it one React does not manage.
    const mount = document.createElement("div");
    host.current?.append(mount);
    setReady(false);
    setError(null);

    const tick = () => {
      const p = player.current;
      if (!p) return;
      const now = p.getCurrentTime();
      setTime(now);
      const t = target.current;
      if (!t) {
        if (p.getPlayerState() !== 1) return;
        const next = linesRef.current.find((l) => l.end > now + 0.3);
        if (next) target.current = { start: Math.min(now, next.start), end: next.end, armed: true };
        return;
      }
      if (!t.armed) t.armed = now >= t.start - 0.5 && now < t.end;
      else if (now < t.start - 1 || now > t.end + 1)
        target.current = null; // the learner seeked away
      else if (now >= t.end) {
        if (repeatRef.current) {
          t.armed = false;
          p.seekTo(t.start, true);
        } else {
          target.current = null;
          p.pauseVideo();
        }
      }
    };

    loadApi().then(
      (YT) => {
        if (gone) return;
        const created = new YT.Player(mount, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: { playsinline: 1, rel: 0 },
          events: {
            onReady: () => {
              player.current = created;
              created.setPlaybackRate(rateRef.current);
              setReady(true);
              timer = window.setInterval(tick, 100);
            },
            onStateChange: (e: { data: number }) => setPlaying(e.data === 1),
            onError: (e: { data: number }) => setError(ERRORS[e.data] ?? "Không phát được video."),
          },
        });
      },
      () =>
        !gone && setError("Không tải được trình phát YouTube. Kiểm tra mạng rồi tải lại trang."),
    );

    const element = host.current;
    return () => {
      gone = true;
      window.clearInterval(timer);
      player.current?.destroy();
      player.current = null;
      element?.replaceChildren();
    };
  }, [videoId]);

  const playRange = useCallback((range: Range) => {
    const p = player.current;
    if (!p) return;
    target.current = { start: range.start, end: range.end, armed: false };
    p.seekTo(range.start, true);
    p.playVideo();
  }, []);

  const toggle = useCallback(() => {
    if (playing) player.current?.pauseVideo();
    else player.current?.playVideo();
  }, [playing]);

  const setRepeat = useCallback((on: boolean) => {
    repeatRef.current = on;
    setRepeatState(on);
  }, []);

  const setRate = useCallback((next: number) => {
    rateRef.current = next;
    setRateState(next);
    player.current?.setPlaybackRate(next);
  }, []);

  return {
    host,
    ready: ready && !error,
    playing,
    time,
    error,
    repeat,
    rate,
    playRange,
    toggle,
    setRepeat,
    setRate,
  };
}
