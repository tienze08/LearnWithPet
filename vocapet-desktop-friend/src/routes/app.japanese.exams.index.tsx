import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { ExamCard } from "@/components/exam/ExamCard";
import { ExamHero, SampleNotice } from "@/components/exam/shared";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/tango/shared";
import { useExamsQuery } from "@/hooks/queries/exam.queries";
import { useMyAttempts } from "@/hooks/stores/exam.store";

export const Route = createFileRoute("/app/japanese/exams/")({
  validateSearch: (search: Record<string, unknown>): { year?: number; month?: 7 | 12 } => ({
    year: Number.isInteger(search.year) ? (search.year as number) : undefined,
    month: search.month === 7 || search.month === 12 ? search.month : undefined,
  }),
  component: ExamLibrary,
});

const YEARS_SHOWN = 4;

function ExamLibrary() {
  const { year, month } = Route.useSearch();
  const navigate = Route.useNavigate();
  const exams = useExamsQuery();
  const { attempts } = useMyAttempts();
  const [expanded, setExpanded] = useState(false);

  const years = [...new Set(exams.data?.map((e) => e.year))].sort((a, b) => b - a);
  const hidden = years.slice(YEARS_SHOWN);
  const showAll = expanded || (year !== undefined && hidden.includes(year));
  const shown = exams.data
    ?.filter((e) => (!year || e.year === year) && (!month || e.month === month))
    .sort((a, b) => b.year - a.year || b.month - a.month);
  const filter = (next: { year?: number; month?: 7 | 12 }) =>
    navigate({ search: { year, month, ...next }, replace: true });
  const levels = [...new Set(exams.data?.map((e) => e.level))];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <ExamHero
        pose="read"
        scene="library"
        aside={
          levels.length === 1 && (
            <p className="rounded-2xl bg-primary px-5 py-3 text-center text-primary-foreground">
              <b className="block text-2xl">JLPT {levels[0]}</b>
              {levels[0] === "N3" && <span className="text-xs">Trình độ trung cấp</span>}
            </p>
          )
        }
      >
        <h1 className="studio-head text-3xl sm:text-4xl">Luyện thi JLPT</h1>
        <p className="mt-2 text-muted-foreground">
          Thử sức với đề thi và theo dõi tiến bộ của bạn.
        </p>
        <Link
          to="/app/japanese/exams/notebook"
          className="studio-link mt-2 inline-flex min-h-11 items-center"
        >
          Sổ tay JLPT
        </Link>
      </ExamHero>

      {exams.data?.some((e) => e.sample) && <SampleNotice />}

      {exams.isPending ? (
        <LoadingBlock rows={4} label="Đang tải danh sách đề" />
      ) : exams.isError ? (
        <ErrorBlock error={exams.error} onRetry={() => exams.refetch()} />
      ) : (
        <>
          <div className="space-y-2">
            <div role="group" aria-label="Lọc theo năm" className="flex flex-wrap gap-2">
              <button
                type="button"
                className="ref-chip !min-h-11 !px-6"
                aria-pressed={!year}
                onClick={() => filter({ year: undefined })}
              >
                Tất cả
              </button>
              {(showAll ? years : years.slice(0, YEARS_SHOWN)).map((y) => (
                <button
                  key={y}
                  type="button"
                  className="ref-chip !min-h-11 !px-6 tabular-nums"
                  aria-pressed={year === y}
                  onClick={() => filter({ year: y })}
                >
                  {y}
                </button>
              ))}
              {hidden.length > 0 && (
                <button
                  type="button"
                  className="ref-chip !min-h-11"
                  aria-expanded={showAll}
                  aria-label={showAll ? "Thu gọn năm" : "Xem thêm năm"}
                  onClick={() => {
                    setExpanded(!showAll);
                    if (showAll && year && hidden.includes(year)) filter({ year: undefined });
                  }}
                >
                  <ChevronDown className={`h-4 w-4 ${showAll ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>
            <div role="group" aria-label="Lọc theo kỳ thi" className="flex flex-wrap gap-2">
              {([undefined, 7, 12] as const).map((m) => (
                <button
                  key={m ?? "all"}
                  type="button"
                  className="ref-chip !min-h-11"
                  aria-pressed={month === m}
                  onClick={() => filter({ month: m })}
                >
                  {m ? `Kỳ tháng ${m}` : "Cả hai kỳ"}
                </button>
              ))}
            </div>
          </div>

          {shown!.length === 0 ? (
            <EmptyBlock title="Chưa có đề phù hợp">
              <button
                type="button"
                className="studio-link min-h-11"
                onClick={() => filter({ year: undefined, month: undefined })}
              >
                Xóa bộ lọc
              </button>
            </EmptyBlock>
          ) : (
            <ul className="space-y-3">
              {shown!.map((e) => (
                <ExamCard
                  key={e.id}
                  exam={e}
                  attempts={attempts.filter((a) => a.examId === e.id)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
