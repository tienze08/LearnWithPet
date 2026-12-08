import { useSyncExternalStore } from "react";
import { ApiError } from "@/api/client";
import { readPageApi } from "@/api/jlptReview.api";
import { squareJpeg } from "@/components/exam/review/cropImage";
import type { ExamImage } from "@/types/exam";
import { bump } from "./aiUsage";
import { readLocally, type ScanLine } from "./localOcr";

export type Engine = "local" | "ai";
export interface ScanText {
  lines: ScanLine[];
  engine: Engine;
}
/** What a person is told when reading failed. `retryAt` is set only when the server said how long to wait. */
export interface ReadError {
  message: string;
  kind?: "RATE_LIMIT" | "QUOTA" | "UNKNOWN";
  retryAt?: number;
  engine: Engine;
}

/** Pause between two Gemini requests, so a burst never trips the per-minute limit. */
const AI_GAP_MS = Number(import.meta.env.VITE_AI_GAP_MS ?? 2000);

/**
 * Session memory only: readings live in this tab until it is reloaded, and are never written to storage or the
 * database. The key names the exam, the image and its size, so a changed file is read again.
 */
const texts = new Map<string, ScanText>();
const errors = new Map<string, ReadError>();
const running = new Map<string, Promise<ScanText>>();
const listeners = new Set<() => void>();
let version = 0;
const changed = () => {
  version++;
  listeners.forEach((l) => l());
};

export const scanKey = (examId: string, image: ExamImage) =>
  `${examId}|${image.src}|${image.width ?? 0}x${image.height ?? 0}`;

let aiTurn: Promise<unknown> = Promise.resolve();
let lastAiStart = 0;
/** Gemini requests go strictly one after another, with the gap between their starts. */
function inAiTurn<T>(job: () => Promise<T>): Promise<T> {
  const run = aiTurn.then(async () => {
    const wait = lastAiStart + AI_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastAiStart = Date.now();
    return job();
  });
  aiTurn = run.catch(() => undefined);
  return run;
}

function failure(e: unknown, engine: Engine): ReadError {
  if (e instanceof ApiError && e.status === 429) {
    return {
      message: e.message,
      kind: e.kind,
      retryAt: e.retryAfterSeconds ? Date.now() + e.retryAfterSeconds * 1000 : undefined,
      engine,
    };
  }
  const message =
    e instanceof Error && e.message !== "Failed to fetch"
      ? e.message.replace(/[.\s]+$/, "")
      : "Không kết nối được máy chủ";
  return { message, engine };
}

/**
 * Reads one page. Nothing runs twice: a finished reading is returned from memory, and a reading already in flight
 * is shared by every caller, so repeated clicks add no requests. A failed reading is not retried here; the learner
 * asks again. An AI reading replaces a local one, but a local one never replaces an AI one.
 */
export function readScan(key: string, image: ExamImage, engine: Engine): Promise<ScanText> {
  const have = texts.get(key);
  if (have && (engine === "local" || have.engine === "ai")) {
    bump({ cached: 1 });
    return Promise.resolve(have);
  }
  const job = running.get(`${key}|${engine}`);
  if (job) return job;

  errors.delete(key);
  const start =
    engine === "ai"
      ? inAiTurn(async () => {
          bump({ ai: 1 });
          const page = await squareJpeg(image.src);
          return {
            lines: (await readPageApi(page.base64, page.mimeType)).lines,
            engine,
          } as ScanText;
        })
      : (bump({ local: 1 }), readLocally(image.src).then((lines): ScanText => ({ lines, engine })));
  if (engine === "ai") bump({ running: 1 });
  const done = start
    .then((text) => {
      texts.set(key, text);
      return text;
    })
    .catch((e) => {
      errors.set(key, failure(e, engine));
      throw e;
    })
    .finally(() => {
      running.delete(`${key}|${engine}`);
      if (engine === "ai") bump({ running: -1 });
      changed();
    });
  running.set(`${key}|${engine}`, done);
  changed();
  done.catch(() => undefined); // the error is shown from `errors`; nobody has to await this
  return done;
}

/** The learner fixed a misread line. Stays in memory like the reading itself. */
export function editLine(key: string, index: number, text: string) {
  const have = texts.get(key);
  const line = have?.lines[index];
  const clean = text.replace(/\s+/g, "");
  if (!have || !line || !clean || clean === line.text) return;
  texts.set(key, {
    ...have,
    lines: have.lines.map((l, i) =>
      i === index ? { ...l, text: clean, confidence: undefined, reading: null } : l,
    ),
  });
  changed();
}

export interface Scan {
  image: ExamImage;
  key: string;
  text: ScanText | undefined;
  error: ReadError | undefined;
  busy: Engine | undefined;
}

/** The state of the given pages. Reading it never starts a reading. */
export function useScans(examId: string, images: ExamImage[]): Scan[] {
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => version,
    () => 0,
  );
  return images.map((image) => {
    const key = scanKey(examId, image);
    return {
      image,
      key,
      text: texts.get(key),
      error: errors.get(key),
      busy: running.has(`${key}|ai`) ? "ai" : running.has(`${key}|local`) ? "local" : undefined,
    };
  });
}
