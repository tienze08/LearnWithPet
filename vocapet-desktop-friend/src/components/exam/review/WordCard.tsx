import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Loader2, Plus, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Definition, FlashCard, PageWord } from "@/api/jlptReview.api";
import { searchTango } from "@/api/tango.api";
import { useDefineWord, useSaveVocab } from "@/hooks/queries/jlptReview.queries";
import type { ExamItem } from "@/lib/exam/session";
import { reviewSource } from "@/lib/exam/source";
import { exactMatch, hanVietOf } from "@/lib/exam/wordLookup";
import type { Exam } from "@/types/exam";

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const SRS: Record<FlashCard["srsStatus"], string> = {
  NEW: "Mới, chưa ôn",
  LEARNING: "Đang học",
  MASTERED: "Đã thuộc",
};

const WIDTH = 320;
const HEIGHT = 300; // room kept for the card when deciding whether it fits below the word

/** Where the card sits: under the selected word, above it when there is no room, inside the screen. Page coordinates. */
function place(anchor: Box) {
  const view = document.documentElement;
  const width = Math.min(WIDTH, view.clientWidth - 16);
  const left = Math.max(
    window.scrollX + 8,
    Math.min(anchor.left, window.scrollX + view.clientWidth - width - 8),
  );
  const below = anchor.top + anchor.height + 8;
  const top =
    below - window.scrollY + HEIGHT > view.clientHeight
      ? Math.max(window.scrollY + 8, anchor.top - HEIGHT - 8)
      : below;
  return { left, top, width };
}

/**
 * The card for one picked word. A word of the reading mode shows its flashcard, its candidates, or the form to add
 * it; selected text always gets the form: the word to check or fix, its Hán Việt, reading and meaning from the
 * library (or an AI suggestion), and the button that saves it.
 */
export function WordCard({
  anchor,
  initialText,
  sentence,
  word,
  exam,
  item,
  attemptId,
  onClose,
}: {
  anchor: Box;
  initialText: string;
  sentence?: string;
  /** A word of the reading mode: its status decides what the card shows. */
  word?: PageWord;
  exam: Exam;
  item: ExamItem;
  attemptId?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const { left, top, width } = place(anchor);
  // In the body: a transformed or filtered ancestor (the cards) would otherwise become the containing block.
  return createPortal(
    <div
      data-word-card=""
      role="dialog"
      aria-label={`Tra từ ${initialText}`}
      style={{ position: "absolute", left, top, width }}
      className="z-50 space-y-2 rounded-2xl border border-border bg-sheet p-3 shadow-xl"
    >
      {word ? (
        <WordBody
          word={word}
          sentence={sentence}
          exam={exam}
          item={item}
          attemptId={attemptId}
          onClose={onClose}
        />
      ) : (
        <ReadyBody
          initialText={initialText}
          sentence={sentence}
          exam={exam}
          item={item}
          attemptId={attemptId}
          onClose={onClose}
        />
      )}
    </div>,
    document.body,
  );
}

const CloseButton = ({ onClose }: { onClose: () => void }) => (
  <button
    type="button"
    aria-label="Đóng"
    onClick={onClose}
    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
  >
    <X aria-hidden className="h-4 w-4" />
  </button>
);

/** A saved word shows its flashcard, a doubtful one its candidates, anything else the form to add it. */
function WordBody({
  word,
  sentence,
  exam,
  item,
  attemptId,
  onClose,
}: {
  word: PageWord;
  sentence?: string;
  exam: Exam;
  item: ExamItem;
  attemptId?: string;
  onClose: () => void;
}) {
  const [shown, setShown] = useState<FlashCard | null>(word.status === "SAVED" ? word.card : null);
  const [asNew, setAsNew] = useState(false);
  if (shown) return <SavedBody card={shown} onClose={onClose} />;
  if (word.status === "REVIEW" && !asNew) {
    return (
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <p lang="ja" className="min-w-0 flex-1 text-lg font-bold">
            {word.surface}
          </p>
          <CloseButton onClose={onClose} />
        </div>
        <p className="text-xs text-muted-foreground">
          {word.note ?? "Có thể là một thẻ bạn đã lưu"}. Chọn thẻ đúng, hoặc thêm như một từ mới.
        </p>
        <ul className="space-y-1">
          {word.candidates.map((card) => (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => setShown(card)}
                className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border px-3 text-left hover:bg-muted"
              >
                <span lang="ja" className="font-bold">
                  {card.word}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {card.meaning}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={() => setAsNew(true)}
        >
          Thêm như một từ mới
        </Button>
      </div>
    );
  }
  return (
    <ReadyBody
      initialText={word.base}
      prefill={word.suggestion ?? (word.reading ? { reading: word.reading, meaning: "" } : null)}
      sentence={sentence}
      exam={exam}
      item={item}
      attemptId={attemptId}
      onClose={onClose}
    />
  );
}

/** The learner's own flashcard: what it says and where it lives. Nothing here creates a second card. */
function SavedBody({ card, onClose }: { card: FlashCard; onClose: () => void }) {
  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p lang="ja" className="break-words text-xl font-bold">
            {card.word}
          </p>
          {card.hanViet && (
            <p className="text-xs font-semibold uppercase text-muted-foreground">{card.hanViet}</p>
          )}
        </div>
        <CloseButton onClose={onClose} />
      </div>
      <p className="rounded-lg bg-yellow-200/60 px-2 py-1 text-xs font-semibold">
        Đã có trong Flashcards · {SRS[card.srsStatus]}
      </p>
      {card.reading && (
        <p lang="ja" className="text-sm">
          {card.reading}
        </p>
      )}
      <p className="text-sm">{card.meaning}</p>
      <p className="text-xs text-muted-foreground">Bộ thẻ: {card.deckName}</p>
      <Button asChild variant="outline" className="min-h-11 w-full">
        <Link to="/app/decks/$deckId" params={{ deckId: String(card.deckId) }}>
          <ExternalLink aria-hidden className="h-4 w-4" />
          Mở trong Flashcards
        </Link>
      </Button>
    </div>
  );
}

function ReadyBody({
  initialText,
  prefill,
  sentence,
  exam,
  item,
  attemptId,
  onClose,
}: {
  initialText: string;
  /** Reading and meaning already known for the word (from the page analysis); empty strings are not shown. */
  prefill?: { reading: string; meaning: string } | null;
  sentence?: string;
  exam: Exam;
  item: ExamItem;
  attemptId?: string;
  onClose: () => void;
}) {
  // The word can be corrected (an image read can be off); the lookup follows after a pause.
  const [word, setWord] = useState(initialText);
  const [looked, setLooked] = useState(initialText);
  useEffect(() => {
    const t = setTimeout(() => setLooked(word.trim()), 400);
    return () => clearTimeout(t);
  }, [word]);

  const lookup = useQuery({
    queryKey: ["word-lookup", looked],
    queryFn: async () => exactMatch(looked, (await searchTango(looked)).vocabularies) ?? null,
    // The page analysis already looked the word up in the catalog; only a word the learner changed needs another.
    enabled: looked.length > 0 && (!prefill || looked !== initialText),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const hit = lookup.data;
  const settled = looked === word.trim();

  // What the learner typed wins; then the library; then the AI suggestion, which is marked as such.
  const [reading, setReading] = useState<string | null>(null);
  const [meaning, setMeaning] = useState<string | null>(null);
  const [ai, setAi] = useState<{ word: string; def: Definition } | null>(null);
  const aiDef = ai?.word === looked ? ai.def : null;
  const fromLibrary = hit
    ? { reading: hit.expression ? hit.kana : "", meaning: hit.primaryMeaning ?? "" }
    : null;
  const known = looked === initialText ? prefill : null;
  const shownReading = reading ?? fromLibrary?.reading ?? aiDef?.reading ?? known?.reading ?? "";
  const shownMeaning = meaning ?? fromLibrary?.meaning ?? aiDef?.meaning ?? known?.meaning ?? "";
  const aiShown = !hit && !!aiDef && (meaning === null || reading === null);
  const hanViet = hanVietOf(word.trim());

  const define = useDefineWord();
  const save = useSaveVocab();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate(
      {
        source: reviewSource(exam, item, attemptId),
        word: word.trim(),
        reading: shownReading,
        hanViet,
        meaning: shownMeaning,
        partOfSpeech: aiDef?.partOfSpeech ?? "NOUN", // the server takes the part of speech of a catalog word
        example: sentence,
      },
      {
        onSuccess: (res) => {
          toast.success(
            !res.created
              ? "Từ này đã được lưu từ câu hỏi này."
              : res.linked
                ? "Đã liên kết với flashcard có sẵn."
                : `Đã thêm vào Flashcards (${res.note.deckName}).`,
          );
          window.getSelection()?.removeAllRanges();
          onClose();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Input
            lang="ja"
            aria-label="Từ"
            value={word}
            maxLength={40}
            onChange={(e) => setWord(e.target.value)}
            className="h-10 bg-sheet text-lg font-bold"
          />
          {hanViet && (
            <p className="mt-1 text-xs font-semibold uppercase text-muted-foreground">{hanViet}</p>
          )}
        </div>
        <CloseButton onClose={onClose} />
      </div>
      {lookup.isFetching || !settled ? (
        <p className="text-xs text-muted-foreground">Đang tra…</p>
      ) : (
        !hit &&
        !aiDef &&
        !known?.meaning && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Chưa có trong từ điển của VocaPet. Bạn nhập nghĩa hoặc nhờ AI gợi ý.
            </p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full"
              disabled={define.isPending || !looked}
              onClick={() =>
                define.mutate(
                  { word: looked, sentence },
                  {
                    onSuccess: (def) => setAi({ word: looked, def }),
                    onError: (err) => toast.error(err.message),
                  },
                )
              }
            >
              {define.isPending ? (
                <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles aria-hidden className="h-4 w-4" />
              )}
              {define.isPending ? "AI đang tra…" : "Nhờ AI tra từ này"}
            </Button>
          </div>
        )
      )}
      {aiShown && (
        <p className="text-xs text-amber-700">AI gợi ý, hãy kiểm tra lại trước khi lưu.</p>
      )}
      <Input
        lang="ja"
        aria-label="Cách đọc"
        placeholder="Cách đọc (hiragana)"
        value={shownReading}
        onChange={(e) => setReading(e.target.value)}
        className="h-10 bg-sheet"
      />
      <Input
        aria-label="Nghĩa tiếng Việt"
        placeholder="Nghĩa tiếng Việt"
        value={shownMeaning}
        onChange={(e) => setMeaning(e.target.value)}
        className="h-10 bg-sheet"
      />
      <Button
        type="submit"
        className="min-h-11 w-full"
        disabled={save.isPending || !word.trim() || !shownMeaning.trim()}
      >
        <Plus aria-hidden className="h-4 w-4" />
        {save.isPending ? "Đang lưu…" : "Thêm vào Flashcards"}
      </Button>
    </form>
  );
}
