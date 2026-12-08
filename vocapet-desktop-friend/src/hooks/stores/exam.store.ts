import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useMeQuery } from "@/hooks/queries/user.queries";
import { groupKey, remainingMs, type ExamItem } from "@/lib/exam/session";
import type { Attempt } from "@/types/exam";

type NewAttempt = Pick<Attempt, "examId" | "owner" | "mode" | "scope" | "durationMs">;

interface ExamState {
  attempts: Record<string, Attempt>;
  /** Starts an attempt, replacing this user's unfinished one of the same exam and mode. */
  start: (input: NewAttempt) => string;
  answer: (id: string, item: ExamItem, choice: number) => void;
  toggleFlag: (id: string, key: string) => void;
  goTo: (id: string, index: number) => void;
  reveal: (id: string, group: string) => void;
  setPaused: (id: string, paused: boolean) => void;
  submit: (id: string) => void;
}

/**
 * Attempts, kept in localStorage until there is an exam API.
 * shortcut: one browser only, and two tabs on the same attempt overwrite each other; move to the server with the API.
 */
export const useExamStore = create<ExamState>()(
  persist(
    (set) => {
      /** Applies a change to an attempt that is still open; submitted attempts are frozen. */
      const update = (id: string, change: (a: Attempt) => Partial<Attempt>) =>
        set((s) => {
          const a = s.attempts[id];
          if (!a || a.submittedAt !== null) return s;
          return { attempts: { ...s.attempts, [id]: { ...a, ...change(a) } } };
        });
      return {
        attempts: {},
        start: (input) => {
          const id =
            globalThis.crypto?.randomUUID?.() ??
            `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
          const now = Date.now();
          const next: Attempt = {
            ...input,
            id,
            answers: {},
            flags: [],
            current: 0,
            revealed: [],
            elapsedMs: 0,
            resumedAt: now,
            startedAt: now,
            submittedAt: null,
          };
          set((s) => {
            const kept = Object.values(s.attempts).filter(
              (a) =>
                a.submittedAt !== null ||
                a.owner !== input.owner ||
                a.examId !== input.examId ||
                a.mode !== input.mode,
            );
            return { attempts: Object.fromEntries([...kept, next].map((a) => [a.id, a])) };
          });
          return id;
        },
        answer: (id, item, choice) =>
          update(id, (a) =>
            a.revealed.includes(groupKey(item.section, item.group.number))
              ? {}
              : { answers: { ...a.answers, [item.key]: choice } },
          ),
        toggleFlag: (id, key) =>
          update(id, (a) => ({
            flags: a.flags.includes(key) ? a.flags.filter((f) => f !== key) : [...a.flags, key],
          })),
        goTo: (id, index) => update(id, () => ({ current: index })),
        reveal: (id, group) =>
          update(id, (a) => (a.mode === "practice" ? { revealed: [...a.revealed, group] } : {})),
        setPaused: (id, paused) =>
          update(id, (a) => {
            // A mock exam never stops its clock.
            if (a.mode !== "practice" || paused === (a.resumedAt === null)) return {};
            const now = Date.now();
            return paused
              ? { elapsedMs: a.durationMs - remainingMs(a, now), resumedAt: null }
              : { resumedAt: now };
          }),
        submit: (id) => update(id, () => ({ submittedAt: Date.now(), resumedAt: null })),
      };
    },
    { name: "vocapet_exam_attempts", version: 1 },
  ),
);

/** The signed-in user's attempts, newest first. `owner` is undefined while the user loads. */
export function useMyAttempts() {
  const me = useMeQuery();
  const owner = me.data?.id;
  const attempts = useExamStore((s) => s.attempts);
  const mine = useMemo(
    () =>
      Object.values(attempts)
        .filter((a) => a.owner === owner)
        .sort((a, b) => b.startedAt - a.startedAt),
    [attempts, owner],
  );
  return { owner, attempts: mine, me };
}
