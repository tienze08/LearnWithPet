import type { Exam, SectionId } from "../../types/exam";

/** Names and the pastel of each section; classes are written out so Tailwind sees them. */
export const SECTION_META: Record<
  SectionId,
  { ja: string; vi: string; soft: string; ink: string; fill: string }
> = {
  vocab: {
    ja: "文字・語彙",
    vi: "Từ vựng",
    soft: "bg-rose",
    ink: "text-rose-ink",
    fill: "bg-rose-ink",
  },
  grammar: { ja: "文法", vi: "Ngữ pháp", soft: "bg-sky", ink: "text-sky-ink", fill: "bg-sky-ink" },
  reading: { ja: "読解", vi: "Đọc hiểu", soft: "bg-mint", ink: "text-primary", fill: "bg-primary" },
  listening: {
    ja: "聴解",
    vi: "Nghe hiểu",
    soft: "bg-lilac",
    ink: "text-lilac-ink",
    fill: "bg-lilac-ink",
  },
};

export const examName = (e: Pick<Exam, "level" | "month" | "year">) =>
  `JLPT ${e.level} – ${String(e.month).padStart(2, "0")}/${e.year}`;

export const formatPercent = (v: number) => `${v.toLocaleString("vi-VN")}%`;
