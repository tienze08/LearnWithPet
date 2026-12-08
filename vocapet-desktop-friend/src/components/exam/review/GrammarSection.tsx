import { useEffect, useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { GrammarNote, ReviewSource } from "@/api/jlptReview.api";
import { loadAllGrammar, type GrammarPoint } from "@/data/japanese/grammar";
import {
  useDeleteGrammar,
  useSaveGrammar,
  useUpdateGrammar,
} from "@/hooks/queries/jlptReview.queries";
import { searchGrammar } from "@/lib/japanese/grammar/search";
import { Field } from "./fields";

const EMPTY = { pattern: "", meaning: "", usage: "", example: "", exampleMeaning: "", note: "" };

/** Several notes per question: create, edit, delete after confirming. A note can link a point of the grammar library. */
export function GrammarSection({ source, saved }: { source: ReviewSource; saved: GrammarNote[] }) {
  const [form, setForm] = useState(EMPTY);
  const [grammarId, setGrammarId] = useState<string | undefined>();
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<GrammarNote | null>(null);
  const save = useSaveGrammar();
  const update = useUpdateGrammar();
  const remove = useDeleteGrammar();
  const set = (k: keyof typeof EMPTY) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (k === "pattern") setGrammarId(undefined);
  };

  const [library, setLibrary] = useState<GrammarPoint[]>([]);
  useEffect(() => {
    void loadAllGrammar().then(setLibrary, () => setLibrary([]));
  }, []);
  const level = source.level as GrammarPoint["level"];
  const suggestions = useMemo(
    () =>
      grammarId || form.pattern.trim().length < 1
        ? []
        : searchGrammar(
            library.filter((g) => g.level === level),
            form.pattern,
          ).slice(0, 4),
    [library, level, form.pattern, grammarId],
  );

  const reset = () => {
    setForm(EMPTY);
    setGrammarId(undefined);
    setEditing(null);
  };
  const pick = (g: GrammarPoint) => {
    setGrammarId(g.id);
    setForm((f) => ({
      ...f,
      pattern: g.displayPattern,
      meaning: f.meaning || g.meaningVi || g.meaningEn,
      usage: f.usage || g.formationVi,
    }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = { source, grammarId, ...form };
    const done = {
      onSuccess: () => {
        toast.success(editing ? "Đã cập nhật ghi chú." : "Đã lưu ghi chú ngữ pháp.");
        reset();
      },
      onError: (err: Error) => toast.error(err.message),
    };
    if (editing)
      update.mutate({ id: editing, input: { ...input, source: current(editing) } }, done);
    else save.mutate(input, done);
  };
  // Editing keeps the note's original source: it may have been taken in another attempt.
  const current = (id: number) => saved.find((n) => n.id === id)?.source ?? source;
  const pending = save.isPending || update.isPending;
  const error = save.error ?? update.error;

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-3">
        <div className="relative">
          <Field
            label="Cấu trúc ngữ pháp"
            value={form.pattern}
            onChange={set("pattern")}
            lang="ja"
            required
          />
          {grammarId && (
            <p className="mt-1 text-xs text-primary">Đã liên kết với Thư viện ngữ pháp.</p>
          )}
          {suggestions.length > 0 && (
            <ul aria-label="Gợi ý từ Thư viện ngữ pháp" className="mt-1 space-y-1">
              {suggestions.map((g) => (
                <li key={g.id}>
                  <button
                    type="button"
                    onClick={() => pick(g)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-lg border border-border bg-sheet px-3 text-left text-sm hover:border-primary"
                  >
                    <b lang="ja">{g.displayPattern}</b>
                    <span className="truncate text-muted-foreground">
                      {g.meaningVi ?? g.meaningEn}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Field label="Nghĩa tiếng Việt" value={form.meaning} onChange={set("meaning")} />
        <Field label="Cách sử dụng" value={form.usage} onChange={set("usage")} multiline />
        <Field
          label="Ví dụ trong đề thi"
          value={form.example}
          onChange={set("example")}
          lang="ja"
          multiline
        />
        <Field
          label="Dịch ví dụ"
          value={form.exampleMeaning}
          onChange={set("exampleMeaning")}
          multiline
        />
        <Field label="Ghi chú cá nhân" value={form.note} onChange={set("note")} multiline />
        <div className="flex gap-2">
          <Button type="submit" className="min-h-11 flex-1" disabled={pending}>
            {pending ? "Đang lưu…" : editing ? "Cập nhật ghi chú" : "Lưu ghi chú"}
          </Button>
          {editing && (
            <Button type="button" variant="outline" className="min-h-11" onClick={reset}>
              Hủy
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            Chưa lưu được: {error.message}
          </p>
        )}
      </form>

      {saved.length > 0 && (
        <ul aria-label="Ghi chú ngữ pháp của câu này" className="space-y-2">
          {saved.map((n) => (
            <li key={n.id} className="rounded-xl bg-rose/60 px-3 py-2 text-sm">
              <div className="flex items-start gap-1">
                <b lang="ja" className="min-w-0 flex-1 text-base">
                  {n.pattern}
                </b>
                <button
                  type="button"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-primary"
                  aria-label={`Sửa ghi chú ${n.pattern}`}
                  onClick={() => {
                    setEditing(n.id);
                    setGrammarId(n.grammarId ?? undefined);
                    setForm({
                      pattern: n.pattern,
                      meaning: n.meaning ?? "",
                      usage: n.usage ?? "",
                      example: n.example ?? "",
                      exampleMeaning: n.exampleMeaning ?? "",
                      note: n.note ?? "",
                    });
                  }}
                >
                  <Pencil aria-hidden className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-destructive"
                  aria-label={`Xóa ghi chú ${n.pattern}`}
                  onClick={() => setDeleting(n)}
                >
                  <Trash2 aria-hidden className="h-4 w-4" />
                </button>
              </div>
              {n.meaning && <p>{n.meaning}</p>}
              {n.example && (
                <p lang="ja" className="mt-1 text-muted-foreground">
                  {n.example}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa ghi chú này?</AlertDialogTitle>
            <AlertDialogDescription>
              Ghi chú “{deleting?.pattern}” sẽ bị xóa và không thể khôi phục.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Giữ lại</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!deleting) return;
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    if (editing === deleting.id) reset();
                    toast.success("Đã xóa ghi chú.");
                  },
                  onError: (err) => toast.error(err.message),
                });
              }}
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
