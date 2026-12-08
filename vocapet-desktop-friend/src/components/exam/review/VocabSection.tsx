import { useEffect, useRef, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ReviewSource, VocabNote } from "@/api/jlptReview.api";
import { searchTango } from "@/api/tango.api";
import { useDeleteVocabNote, useSaveVocab } from "@/hooks/queries/jlptReview.queries";
import { exactMatch, hanVietOf } from "@/lib/exam/wordLookup";
import type { PartOfSpeech } from "@/types/vocabulary";
import { Field, FieldRow } from "./fields";

const POS: { value: PartOfSpeech; label: string }[] = [
  { value: "NOUN", label: "Danh từ" },
  { value: "VERB", label: "Động từ" },
  { value: "ADJECTIVE", label: "Tính từ" },
  { value: "ADVERB", label: "Trạng từ" },
];

const EMPTY = {
  word: "",
  reading: "",
  hanViet: "",
  meaning: "",
  example: "",
  exampleMeaning: "",
  note: "",
};

/** Saves a word as a flashcard (the existing deck and SRS); the saved words of this question are listed below. */
export function VocabSection({ source, saved }: { source: ReviewSource; saved: VocabNote[] }) {
  const [form, setForm] = useState(EMPTY);
  const [pos, setPos] = useState<PartOfSpeech>("NOUN");
  const save = useSaveVocab();
  const remove = useDeleteVocabNote();
  // Fields the learner typed themselves are never overwritten by a suggestion.
  const touched = useRef(new Set<string>());
  const set = (k: keyof typeof EMPTY) => (v: string) => {
    touched.current.add(k);
    setForm((f) => ({ ...f, [k]: v }));
  };

  // Suggest Hán Việt (Unihan data) at once, and the reading and meaning of a matching catalog word after a pause.
  useEffect(() => {
    const word = form.word.trim();
    const suggest = (patch: Partial<typeof EMPTY>) =>
      setForm((f) => {
        const next = { ...f };
        for (const [k, v] of Object.entries(patch) as [keyof typeof EMPTY, string][])
          if (v && !touched.current.has(k)) next[k] = v;
        return next;
      });
    suggest({ hanViet: hanVietOf(word) });
    if (!word) return;
    const timer = setTimeout(() => {
      searchTango(word)
        .then((res) => {
          const hit = exactMatch(word, res.vocabularies);
          if (hit)
            suggest({ reading: hit.expression ? hit.kana : "", meaning: hit.primaryMeaning ?? "" });
        })
        .catch(() => undefined); // suggestions are optional
    }, 400);
    return () => clearTimeout(timer);
  }, [form.word]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(
      { source, ...form, partOfSpeech: pos },
      {
        onSuccess: (res) => {
          toast.success(
            !res.created
              ? "Từ này đã được lưu từ câu hỏi này."
              : res.linked
                ? "Đã liên kết với flashcard có sẵn."
                : `Đã thêm vào Flashcards (${res.note.deckName}).`,
          );
          setForm(EMPTY);
          touched.current.clear();
        },
        // The form keeps what was typed, so a failed request loses nothing.
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3">
        <FieldRow>
          <Field label="Từ (Kanji)" value={form.word} onChange={set("word")} lang="ja" required />
          <Field
            label="Cách đọc (Hiragana)"
            value={form.reading}
            onChange={set("reading")}
            lang="ja"
          />
          <Field label="Hán Việt" value={form.hanViet} onChange={set("hanViet")} />
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Loại từ</span>
            <select
              value={pos}
              onChange={(e) => setPos(e.target.value as PartOfSpeech)}
              className="h-9 w-full rounded-md border border-input bg-sheet px-3"
            >
              {POS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </FieldRow>
        <Field label="Nghĩa tiếng Việt" value={form.meaning} onChange={set("meaning")} required />
        <Field
          label="Ví dụ tiếng Nhật"
          value={form.example}
          onChange={set("example")}
          lang="ja"
          multiline
        />
        <Field
          label="Dịch nghĩa ví dụ"
          value={form.exampleMeaning}
          onChange={set("exampleMeaning")}
          multiline
        />
        <Field
          label="Ghi chú cá nhân (không bắt buộc)"
          value={form.note}
          onChange={set("note")}
          multiline
        />
        <Button type="submit" className="min-h-11 w-full" disabled={save.isPending}>
          <Plus aria-hidden className="h-4 w-4" />
          {save.isPending ? "Đang lưu…" : "Thêm vào Flashcards"}
        </Button>
        {save.isError && (
          <p role="alert" className="text-sm text-destructive">
            Chưa lưu được: {save.error.message}
          </p>
        )}
      </form>

      {saved.length > 0 && (
        <ul aria-label="Từ đã lưu từ câu này" className="space-y-2">
          {saved.map((n) => (
            <li
              key={n.id}
              className="flex items-start gap-2 rounded-xl bg-primary-soft px-3 py-2 text-sm"
            >
              <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <b lang="ja">{n.word}</b>
                {n.reading && <span lang="ja"> ({n.reading})</span>} — {n.meaning}
                <span className="block text-xs text-muted-foreground">
                  Đã lưu trong {n.deckName}
                </span>
              </span>
              <button
                type="button"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-destructive"
                aria-label={`Bỏ ghi chú từ ${n.word} (flashcard vẫn được giữ)`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(n.id, { onError: (err) => toast.error(err.message) })}
              >
                <Trash2 aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
