// MOCK DATA, to be replaced by the exam API (src/api/exam.api.ts is the only reader).
// The structure (問題 counts, times) is illustrative; every question, choice and answer key is a labelled placeholder.
// Nothing here is real JLPT content. No audio, images or explanations exist, so none are invented.
import type { Exam, ExamQuestion, ExamSection, SectionId } from "../../../types/exam";

/** Question counts per 問題; `first` is the number of the section's first 問題. */
type Shape = Record<SectionId, { minutes: number; first: number; counts: number[] }>;

const SHAPE_102: Shape = {
  vocab: { minutes: 30, first: 1, counts: [8, 6, 11, 5, 5] },
  grammar: { minutes: 25, first: 1, counts: [13, 5, 5] },
  reading: { minutes: 45, first: 4, counts: [4, 6, 4, 2] },
  listening: { minutes: 40, first: 1, counts: [6, 6, 3, 4, 9] },
};
// A second shape, so the UI is exercised against exams that differ.
const SHAPE_ALT: Shape = {
  ...SHAPE_102,
  grammar: { minutes: 25, first: 1, counts: [13, 5, 4] },
  listening: { minutes: 40, first: 1, counts: [6, 6, 3, 4] },
};

function question(section: SectionId, group: number, number: number): ExamQuestion {
  const choices = section === "listening" && group >= 4 ? 3 : 4;
  return {
    number,
    prompt: `これはサンプル{問題|もんだい}です。（ ＿＿＿ ）［問題${group}・${number}］`,
    passage:
      section === "reading"
        ? "これは{読解|どっかい}のサンプル{本文|ほんぶん}です。実際の試験データが登録されると、ここに本文が表示されます。長い文章でも読みやすいように、行の間を広くしています。"
        : undefined,
    choices: Array.from({ length: choices }, (_, i) => `サンプル{選択肢|せんたくし} ${i + 1}`),
    answer: (group + number) % choices,
  };
}

const sections = (shape: Shape): ExamSection[] =>
  (Object.keys(shape) as SectionId[]).map((id) => ({
    id,
    durationMinutes: shape[id].minutes,
    groups: shape[id].counts.map((count, i) => {
      const number = shape[id].first + i;
      return {
        number,
        instruction: "（サンプル）正しいものを一つ選んでください。",
        questions: Array.from({ length: count }, (_, q) => question(id, number, q + 1)),
      };
    }),
  }));

const SITTINGS: [number, 7 | 12][] = [
  [2024, 12],
  [2024, 7],
  [2023, 12],
  [2023, 7],
  [2022, 12],
  [2022, 7],
  [2021, 12],
  [2021, 7],
  [2020, 12],
  [2019, 7],
];

export const MOCK_EXAMS: Exam[] = SITTINGS.map(([year, month]) => ({
  id: `n3-${year}-${String(month).padStart(2, "0")}`,
  level: "N3",
  year,
  month,
  sample: true,
  sections: sections(year >= 2022 ? SHAPE_102 : SHAPE_ALT),
}));
