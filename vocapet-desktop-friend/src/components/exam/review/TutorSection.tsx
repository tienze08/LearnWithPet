import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAskTutor } from "@/hooks/queries/jlptReview.queries";
import type { TutorInput } from "@/api/jlptReview.api";

/**
 * Asks the AI about this question. The question and the answer live only in this component: nothing is
 * stored, so to keep what was learned the learner writes a grammar note.
 */
export function TutorSection({ context }: { context: Omit<TutorInput, "question"> }) {
  const [question, setQuestion] = useState("");
  const ask = useAskTutor();

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        ask.mutate({ ...context, question: question.trim() });
      }}
    >
      <label className="block space-y-1 text-sm">
        <span className="font-semibold">Bạn thắc mắc điều gì về câu này?</span>
        <Textarea
          rows={2}
          maxLength={500}
          value={question}
          className="bg-sheet"
          placeholder="Ví dụ: Vì sao đáp án 1 đúng? ～ことにする khác ～ことになる thế nào?"
          onChange={(e) => setQuestion(e.target.value)}
        />
      </label>
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={ask.isPending || !question.trim()}
      >
        <Send aria-hidden className="h-4 w-4" />
        {ask.isPending ? "AI đang trả lời…" : "Hỏi AI"}
      </Button>
      {ask.isError && (
        <p role="alert" className="text-sm text-destructive">
          {ask.error.message}
        </p>
      )}
      {ask.data && (
        <div
          aria-live="polite"
          className="whitespace-pre-wrap rounded-xl bg-butter/60 p-3 text-sm leading-relaxed"
        >
          {ask.data.answer}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Cuộc trò chuyện không được lưu. Muốn giữ lại kiến thức, hãy tạo ghi chú ngữ pháp.
      </p>
    </form>
  );
}
