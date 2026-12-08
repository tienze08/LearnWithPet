import { useState } from "react";
import { BookOpen, Layers, Sparkles } from "lucide-react";
import { ErrorBlock, LoadingBlock } from "@/components/tango/shared";
import { useQuestionNotes } from "@/hooks/queries/jlptReview.queries";
import { examName, SECTION_META } from "@/lib/exam/labels";
import type { ExamItem } from "@/lib/exam/session";
import { reviewSource } from "@/lib/exam/source";
import type { Exam } from "@/types/exam";
import { PanelSection } from "./fields";
import { GrammarSection } from "./GrammarSection";
import { TutorSection } from "./TutorSection";
import { VocabSection } from "./VocabSection";

/** The Furigana markup "{漢字|かんじ}" as plain text, for what is sent to the AI. */
const plain = (s?: string) => s?.replace(/\{([^|}]*)\|[^}]*\}/g, "$1");

type Open = "vocab" | "grammar" | "ai";

/** "Ôn tập & Ghi chú": save words as flashcards, take grammar notes and ask the AI, all about one question. */
export function ReviewPanel({
  exam,
  item,
  attemptId,
  chosen,
}: {
  exam: Exam;
  item: ExamItem;
  attemptId?: string;
  chosen?: number;
}) {
  const [open, setOpen] = useState<Open | null>("vocab");
  const notes = useQuestionNotes(exam.id, item.key);
  const source = reviewSource(exam, item, attemptId);
  const { question: q, group } = item;
  const toggle = (k: Open) => setOpen(open === k ? null : k);
  const count = (n?: number) =>
    n ? (
      <span className="rounded-full bg-primary px-2 text-xs text-primary-foreground">{n}</span>
    ) : null;

  return (
    <div className="space-y-3">
      <header>
        <h2 className="studio-head text-xl">Ôn tập & Ghi chú</h2>
        <p className="text-sm text-muted-foreground">
          Câu {q.number} · <span lang="ja">{SECTION_META[item.section].ja}</span> · {examName(exam)}
        </p>
      </header>
      {notes.isPending ? (
        <LoadingBlock rows={2} label="Đang tải ghi chú" />
      ) : notes.isError ? (
        <ErrorBlock error={notes.error} onRetry={() => notes.refetch()} />
      ) : (
        <>
          <PanelSection
            title="Lưu từ vựng thành Flashcards"
            icon={<Layers className="h-5 w-5 text-primary" />}
            tone="bg-mint/60"
            open={open === "vocab"}
            onToggle={() => toggle("vocab")}
            badge={count(notes.data.vocabulary.length)}
          >
            <VocabSection source={source} saved={notes.data.vocabulary} />
          </PanelSection>
          <PanelSection
            title="Lưu ghi chú ngữ pháp"
            icon={<BookOpen className="h-5 w-5 text-rose-ink" />}
            tone="bg-rose/60"
            open={open === "grammar"}
            onToggle={() => toggle("grammar")}
            badge={count(notes.data.grammar.length)}
          >
            <GrammarSection source={source} saved={notes.data.grammar} />
          </PanelSection>
        </>
      )}
      <PanelSection
        title="Hỏi AI về ngữ pháp"
        icon={<Sparkles className="h-5 w-5 text-amber-500" />}
        tone="bg-butter/50"
        open={open === "ai"}
        onToggle={() => toggle("ai")}
      >
        <TutorSection
          key={item.key}
          context={{
            examId: exam.id,
            examName: examName(exam),
            level: exam.level,
            section: `${SECTION_META[item.section].ja} (${SECTION_META[item.section].vi})`,
            instruction: plain(group.instruction),
            passage: plain(q.passage),
            prompt: plain(q.prompt),
            choices: q.choices.map((c) => plain(c) ?? c),
            correctChoice: q.answer,
            chosenChoice: chosen,
          }}
        />
      </PanelSection>
    </div>
  );
}
