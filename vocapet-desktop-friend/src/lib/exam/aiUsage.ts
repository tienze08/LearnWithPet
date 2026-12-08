import { useSyncExternalStore } from "react";

/** What this tab has spent on reading scans. Counted here, not on the server: the server has no quota to report. */
export interface Usage {
  /** Gemini requests started (a failed one counts: it used the quota or the rate limit all the same). */
  ai: number;
  /** Local (in-browser) readings. */
  local: number;
  /** Times a cached result was used instead of reading again. */
  cached: number;
  /** Gemini requests waiting or in flight. */
  running: number;
}

let usage: Usage = { ai: 0, local: 0, cached: 0, running: 0 };
const listeners = new Set<() => void>();

export function bump(change: Partial<Record<keyof Usage, number>>) {
  usage = { ...usage };
  for (const k of Object.keys(change) as (keyof Usage)[]) usage[k] += change[k] ?? 0;
  listeners.forEach((l) => l());
}

export const useUsage = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => usage,
    () => usage,
  );
