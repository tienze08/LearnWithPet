import { Puzzle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { SECTION_META } from "@/lib/exam/labels";
import type { ExamSection, ScopePart, SectionId } from "@/types/exam";

/** Picks one section of an exam, then some or all of its 問題. */
export function SectionSelector({
  sections,
  value,
  onChange,
}: {
  sections: ExamSection[];
  value: ScopePart | null;
  onChange: (value: ScopePart) => void;
}) {
  const section = sections.find((s) => s.id === value?.section);
  const all = (id: SectionId): ScopePart => ({
    section: id,
    groups: sections.find((s) => s.id === id)!.groups.map((g) => g.number),
  });

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Phần muốn luyện" className="grid grid-cols-2 gap-3">
        {sections.map((s) => {
          const meta = SECTION_META[s.id];
          const selected = value?.section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={selected}
              onClick={() => !selected && onChange(all(s.id))}
              className={`flex min-h-20 items-center gap-3 rounded-2xl border-2 p-3 text-left transition-transform hover:-translate-y-px ${meta.soft} ${
                selected ? "border-primary" : "border-transparent"
              }`}
            >
              <Puzzle aria-hidden className={`h-7 w-7 shrink-0 fill-current ${meta.ink}`} />
              <span className="min-w-0">
                <span lang="ja" className="block font-bold">
                  {meta.ja}
                </span>
                <span className="block text-sm">({meta.vi})</span>
              </span>
            </button>
          );
        })}
      </div>

      {section && value ? (
        <fieldset key={section.id} className="studio-rise space-y-2">
          <legend className="sr-only">Chọn 問題 trong phần {SECTION_META[section.id].vi}</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
            <Checkbox
              className="rounded-[4px]"
              checked={
                value.groups.length === section.groups.length
                  ? true
                  : value.groups.length > 0 && "indeterminate"
              }
              onCheckedChange={(on) =>
                onChange(on === true ? all(section.id) : { section: section.id, groups: [] })
              }
            />
            Chọn cả phần
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {section.groups.map((g) => (
              <label
                key={g.number}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border bg-sheet px-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary-soft"
              >
                <Checkbox
                  className="rounded-[4px]"
                  checked={value.groups.includes(g.number)}
                  onCheckedChange={(on) =>
                    onChange({
                      section: section.id,
                      groups:
                        on === true
                          ? [...value.groups, g.number]
                          : value.groups.filter((n) => n !== g.number),
                    })
                  }
                />
                <span lang="ja" className="font-semibold">
                  問題{g.number}
                </span>
                <span className="ml-auto text-sm text-muted-foreground">
                  {g.questions.length} câu
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="text-sm text-muted-foreground">Chọn một phần để xem các 問題 của đề này.</p>
      )}
    </div>
  );
}
