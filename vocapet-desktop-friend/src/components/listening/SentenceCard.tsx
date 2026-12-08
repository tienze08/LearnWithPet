// One line of a video lesson. The level only changes how much of the sentence is given as a hint:
// EASY and MEDIUM show some words and ask for the rest; HARD asks for the whole sentence.
import { useRef, useState } from "react";
import { Check, Eye, X } from "lucide-react";
import { Ruby } from "@/components/kanji-map/Ruby";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { accuracyOf, gradeBlank, gradeDictation, typedWords } from "@/lib/listening/grade";
import type { Submitted } from "@/lib/listening/session";
import type { Difficulty, Line } from "@/lib/listening/types";
import { hiddenTokens, tokensOf, type Token } from "@/lib/listening/video";

export const Dots = ({ token }: { token: Token }) => (
  <span
    title={`${token.kana.length} chữ kana`}
    aria-label={`Từ ẩn, ${token.kana.length} chữ kana`}
    className="inline-block rounded-xl border border-border bg-sheet px-2.5 py-1 tracking-widest"
  >
    {"•".repeat(token.kana.length)}
  </span>
);

const Word = ({ token, furigana }: { token: Token; furigana: boolean }) => (
  <span className="inline-block rounded-xl border border-primary bg-primary-soft px-3 py-1 font-bold text-primary">
    {furigana ? <Ruby segments={token.ruby} /> : <span lang="ja">{token.text}</span>}
  </span>
);

export function SentenceCard({
  line,
  level,
  foldKana,
  furigana,
  showAll,
  onSubmit,
}: {
  line: Line;
  level: Difficulty;
  foldKana: boolean;
  furigana: boolean;
  /** "Show all words" was pressed: nothing is left to answer. */
  showAll: boolean;
  onSubmit: (result: Submitted) => void;
}) {
  const tokens = tokensOf(line);
  const hidden = hiddenTokens(tokens, level);
  const whole = level === "HARD";
  const [values, setValues] = useState<Record<number, string>>({});
  const [sentence, setSentence] = useState("");
  const [opened, setOpened] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<Submitted | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  /** Blanks already typed right: each shows its word at once. */
  const [solved, setSolved] = useState<Set<number>>(new Set());

  const open = showAll || !!result;
  const asked = [...hidden].sort((a, b) => a - b).filter((i) => !opened.has(i) && !solved.has(i));
  const ready =
    !open &&
    (whole ? !!sentence.trim() : asked.length > 0 && asked.every((i) => values[i]?.trim()));
  const right = (i: number, value = values[i] ?? "") =>
    gradeBlank(line, { text: tokens[i].text, kind: "word" }, value);
  // Hard level: the leading words typed so far.
  const words = tokens.flatMap((t, i) => (t.word ? [{ i, text: t.text, kana: t.kana }] : []));
  const typed = new Set(
    whole ? words.slice(0, typedWords(line, words, sentence, foldKana)).map((w) => w.i) : [],
  );

  const finish = (next: Submitted) => {
    setResult(next);
    onSubmit(next);
  };
  // An opened word counts as a mistake.
  const finishWhole = (value: string) => {
    const graded = gradeDictation(line, value, [], foldKana);
    finish({
      correct: graded.correct && opened.size === 0,
      submittedText: value.trim(),
      accuracy: graded.correct ? 1 : accuracyOf(line, value, foldKana),
    });
  };
  /** `typedValues` is passed in because state does not hold the last keystroke yet. */
  const finishBlanks = (good: Set<number>, typedValues = values) =>
    finish({
      correct: good.size === hidden.size,
      words: [...hidden].map((i) => tokens[i].text).filter((w) => !w.includes(",")),
      submittedText: [...hidden]
        .sort((a, b) => a - b)
        .map((i) => typedValues[i] ?? "")
        .join(" / "),
      accuracy: good.size / hidden.size,
    });

  const submit = () => {
    if (!ready) return;
    if (whole) finishWhole(sentence);
    else finishBlanks(new Set([...solved, ...asked.filter((i) => right(i))]));
  };

  /** Runs on every keystroke, except while an IME is still composing. */
  const check = (i: number, value: string) => {
    if (open || solved.has(i) || !right(i, value)) return;
    const good = new Set(solved).add(i);
    setSolved(good);
    const left = asked.filter((j) => j !== i);
    if (left.length) inputs.current[left.find((j) => j > i) ?? left[0]]?.focus();
    else finishBlanks(good, { ...values, [i]: value });
  };
  const checkWhole = (value: string) => {
    if (!open && gradeDictation(line, value, [], foldKana).correct) finishWhole(value);
  };

  const reveal = (i: number) => (
    <button
      type="button"
      className="grid h-8 w-8 place-items-center text-muted-foreground hover:text-primary"
      aria-label="Mở từ này (tính là lỗi)"
      onClick={() => {
        setOpened((all) => new Set(all).add(i));
        // Opening the last missing word finishes the line too.
        if (!whole && !open && asked.every((j) => j === i)) finishBlanks(solved);
      }}
    >
      <Eye className="h-4 w-4" />
    </button>
  );

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="space-y-3 rounded-2xl border border-border bg-sheet p-4">
        <p className="text-xs font-bold uppercase text-muted-foreground">
          Gõ những gì bạn nghe được
        </p>
        {whole && (
          <Textarea
            lang="ja"
            rows={3}
            maxLength={200}
            value={sentence}
            readOnly={open}
            onChange={(e) => {
              setSentence(e.target.value);
              if (!(e.nativeEvent as InputEvent).isComposing) checkWhole(e.target.value);
            }}
            onCompositionEnd={(e) => checkWhole(e.currentTarget.value)}
            onKeyDown={(e) => {
              // Enter that confirms an IME conversion must not submit.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            aria-label="Chép lại cả câu bạn nghe được"
            placeholder="Gõ câu trả lời của bạn ở đây…"
            className="rounded-2xl bg-sheet text-lg md:text-lg"
          />
        )}

        <div lang="ja" className="flex flex-wrap items-end gap-x-1.5 gap-y-3 text-xl leading-loose">
          {tokens.map((t, i) => {
            if (!t.word) return <span key={i}>{t.text}</span>;
            if (!hidden.has(i)) return <Word key={i} token={t} furigana={furigana} />;
            const ok = solved.has(i)
              ? true
              : result
                ? whole
                  ? result.correct
                  : !opened.has(i) && right(i)
                : null;
            if (open || opened.has(i) || solved.has(i) || typed.has(i))
              return (
                <span key={i} className="grid justify-items-center">
                  {ok !== null &&
                    !whole &&
                    (ok ? (
                      <Check aria-label="Đúng" className="h-4 w-4 text-primary" />
                    ) : (
                      <X aria-label="Sai" className="h-4 w-4 text-seal-ink" />
                    ))}
                  <Word token={t} furigana={furigana} />
                </span>
              );
            return (
              <span key={i} className="grid justify-items-center">
                {reveal(i)}
                {whole ? (
                  <Dots token={t} />
                ) : (
                  <input
                    ref={(el) => void (inputs.current[i] = el)}
                    lang="ja"
                    autoComplete="off"
                    value={values[i] ?? ""}
                    onChange={(e) => {
                      const { value } = e.target;
                      setValues((all) => ({ ...all, [i]: value }));
                      if (!(e.nativeEvent as InputEvent).isComposing) check(i, value);
                    }}
                    onCompositionEnd={(e) => check(i, e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) {
                        if (e.key === "Enter") e.preventDefault();
                      } else if (e.key === " ") {
                        e.preventDefault();
                        const after = asked.find((j) => j > i) ?? asked[0];
                        inputs.current[after]?.focus();
                      }
                    }}
                    title={`${t.kana.length} chữ kana`}
                    aria-label={`Từ còn thiếu, ${t.kana.length} chữ kana`}
                    placeholder={"•".repeat(t.kana.length)}
                    style={{ width: `${Math.max(3, t.kana.length + 1)}em` }}
                    className="max-w-full border-b-2 border-primary bg-transparent text-center"
                  />
                )}
              </span>
            );
          })}
        </div>
        {!open && (
          <p className="text-xs text-muted-foreground">
            {whole ? "" : "Space: ô tiếp theo · "}Enter: kiểm tra · Từ được mở bị tính là lỗi. Gõ
            kana hoặc romaji đều được.
          </p>
        )}
      </div>

      {result && (
        <div
          role="status"
          className={`studio-rise rounded-2xl border p-4 ${result.correct ? "border-primary bg-primary-soft text-primary" : "border-seal bg-peach text-seal-ink"}`}
        >
          <p className="flex items-center gap-2 font-bold uppercase">
            {result.correct ? (
              <Check aria-hidden className="h-5 w-5" />
            ) : (
              <X aria-hidden className="h-5 w-5" />
            )}
            {result.correct
              ? "Chính xác!"
              : `Chưa đúng · khớp ${Math.round((result.accuracy ?? 0) * 100)}%`}
          </p>
          {!result.correct && (
            <p className="mt-1 text-sm text-foreground">
              Bạn viết: <span lang="ja">{result.submittedText}</span>
            </p>
          )}
        </div>
      )}
      {open && (
        <div className="space-y-1 border-t border-border pt-3">
          <p className="ref-chip !min-h-0 text-xs font-bold uppercase">Bản dịch</p>
          <p className="text-sm text-muted-foreground">{line.meaningVi}</p>
        </div>
      )}
      {!open && (
        <Button type="submit" className="h-12 w-full rounded-full" disabled={!ready}>
          <Check className="mr-2 h-4 w-4" /> Kiểm tra đáp án
        </Button>
      )}
    </form>
  );
}
