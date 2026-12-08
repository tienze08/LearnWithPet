import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import { ExamHero } from "@/components/exam/shared";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/tango/shared";
import { Input } from "@/components/ui/input";
import type { GrammarNote, ReviewSource, VocabNote } from "@/api/jlptReview.api";
import { useExamsQuery } from "@/hooks/queries/exam.queries";
import { useNotebook } from "@/hooks/queries/jlptReview.queries";
import { useMyAttempts } from "@/hooks/stores/exam.store";
import { SECTION_META } from "@/lib/exam/labels";
import { parseQuestionKey, pickAttempt, questionLink } from "@/lib/exam/source";
import type { Attempt, SectionId } from "@/types/exam";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const SECTIONS = Object.keys(SECTION_META) as SectionId[];

export const Route = createFileRoute("/app/japanese/exams/notebook")({
  component: Notebook,
});

function Notebook() {
  const [level, setLevel] = useState<string>();
  const [examId, setExamId] = useState<string>();
  const [section, setSection] = useState<SectionId>();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"vocabulary" | "grammar">("vocabulary");
  const exams = useExamsQuery();
  const notes = useNotebook({ level, examId, section, q: q.trim() });
  const { attempts } = useMyAttempts();

  const list = notes.data?.[tab] ?? [];
  const chip = (label: string, active: boolean, on: () => void) => (
    <button
      key={label}
      type="button"
      className="ref-chip !min-h-11"
      aria-pressed={active}
      onClick={on}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to="/app/japanese/exams"
        className="studio-link inline-flex min-h-11 items-center gap-1"
      >
        <ArrowLeft aria-hidden className="h-4 w-4" /> Về danh sách đề
      </Link>
      <ExamHero pose="read" scene="library">
        <h1 className="studio-head text-3xl sm:text-4xl">Sổ tay JLPT</h1>
        <p className="mt-2 text-muted-foreground">
          Từ vựng và ngữ pháp bạn đã lưu từ các đề thi. Từ vựng nằm trong Flashcards để ôn theo
          lịch.
        </p>
      </ExamHero>

      <div className="space-y-2">
        <div className="relative">
          <Search
            aria-hidden
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Tìm từ vựng hoặc cấu trúc ngữ pháp"
            placeholder="Tìm từ vựng hoặc cấu trúc ngữ pháp"
            className="h-11 bg-sheet pl-9"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div role="group" aria-label="Lọc theo cấp độ" className="flex flex-wrap gap-2">
          {chip("Mọi cấp độ", !level, () => setLevel(undefined))}
          {LEVELS.map((l) => chip(l, level === l, () => setLevel(l)))}
        </div>
        <div role="group" aria-label="Lọc theo phần thi" className="flex flex-wrap gap-2">
          {chip("Mọi phần", !section, () => setSection(undefined))}
          {SECTIONS.map((s) => chip(SECTION_META[s].vi, section === s, () => setSection(s)))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="font-semibold">Kỳ thi</span>
          <select
            value={examId ?? ""}
            onChange={(e) => setExamId(e.target.value || undefined)}
            className="h-11 rounded-md border border-input bg-sheet px-3"
          >
            <option value="">Tất cả kỳ thi</option>
            {exams.data?.map((e) => (
              <option key={e.id} value={e.id}>
                {e.level} – {String(e.month).padStart(2, "0")}/{e.year}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div role="tablist" aria-label="Loại ghi chú" className="flex gap-2">
        {(["vocabulary", "grammar"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className="ref-chip !min-h-11 !px-6"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t === "vocabulary" ? "Flashcard từ vựng" : "Ghi chú ngữ pháp"} (
            {notes.data?.[t].length ?? 0})
          </button>
        ))}
      </div>

      {notes.isPending ? (
        <LoadingBlock rows={3} label="Đang tải sổ tay" />
      ) : notes.isError ? (
        <ErrorBlock error={notes.error} onRetry={() => notes.refetch()} />
      ) : list.length === 0 ? (
        <EmptyBlock title="Chưa có ghi chú nào">
          Mở “Xem lại đáp án” sau khi làm đề rồi lưu từ vựng hoặc ngữ pháp từ câu hỏi.
        </EmptyBlock>
      ) : (
        <ul className="space-y-3">
          {list.map((n) => (
            <li key={`${tab}-${n.id}`} className="ref-card !bg-sheet space-y-2 p-4">
              {tab === "vocabulary" ? (
                <VocabItem n={n as VocabNote} />
              ) : (
                <GrammarItem n={n as GrammarNote} />
              )}
              <Source source={n.source} attempt={pickAttempt(attempts, n.source)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function VocabItem({ n }: { n: VocabNote }) {
  return (
    <>
      <p>
        <b lang="ja" className="text-xl">
          {n.word}
        </b>
        {n.reading && (
          <span lang="ja" className="ml-2 text-muted-foreground">
            {n.reading}
          </span>
        )}
        {n.hanViet && (
          <span className="ml-2 text-xs uppercase text-muted-foreground">{n.hanViet}</span>
        )}
      </p>
      <p>{n.meaning}</p>
      {n.example && (
        <p lang="ja" className="text-sm text-muted-foreground">
          {n.example}
          {n.exampleMeaning && <span lang="vi"> — {n.exampleMeaning}</span>}
        </p>
      )}
      {n.note && <p className="studio-note text-sm">{n.note}</p>}
      <Link
        to="/app/decks/$deckId"
        params={{ deckId: String(n.deckId) }}
        className="studio-link inline-flex min-h-11 items-center text-sm"
      >
        Flashcard trong {n.deckName}
      </Link>
    </>
  );
}

function GrammarItem({ n }: { n: GrammarNote }) {
  return (
    <>
      <p lang="ja" className="text-xl font-bold">
        {n.pattern}
      </p>
      {n.meaning && <p>{n.meaning}</p>}
      {n.usage && <p className="text-sm">{n.usage}</p>}
      {n.example && (
        <p lang="ja" className="text-sm text-muted-foreground">
          {n.example}
          {n.exampleMeaning && <span lang="vi"> — {n.exampleMeaning}</span>}
        </p>
      )}
      {n.note && <p className="studio-note text-sm">{n.note}</p>}
      {n.grammarId && (
        <Link
          to="/app/japanese/grammar/$grammarId"
          params={{ grammarId: n.grammarId }}
          className="studio-link inline-flex min-h-11 items-center text-sm"
        >
          Xem trong Thư viện ngữ pháp
        </Link>
      )}
    </>
  );
}

/** Where the note came from. The link opens the question itself, so it works without any attempt. */
function Source({ source: s, attempt }: { source: ReviewSource; attempt?: Attempt }) {
  const ref = parseQuestionKey(s.questionKey);
  const meta = ref && SECTION_META[ref.section];
  const link = questionLink(s.examId, s.questionKey);
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
      <span>
        JLPT {s.level} – {String(s.examMonth).padStart(2, "0")}/{s.examYear} ·{" "}
        <span lang="ja">{meta?.ja ?? s.section}</span> · 問題{ref?.group} · Câu {ref?.number}
      </span>
      <Link {...link} className="studio-link inline-flex min-h-11 items-center">
        Về câu hỏi gốc
      </Link>
      {attempt && (
        <Link
          to="/app/japanese/exams/$examId/result/$attemptId"
          params={{ examId: s.examId, attemptId: attempt.id }}
          search={{ q: s.questionKey }}
          className="studio-link inline-flex min-h-11 items-center"
        >
          Trong bài làm của bạn
        </Link>
      )}
    </p>
  );
}
