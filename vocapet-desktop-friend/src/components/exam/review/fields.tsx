import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** A labelled field; `multiline` makes it a textarea. */
export function Field({
  label,
  value,
  onChange,
  multiline,
  lang,
  required,
  maxLength,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  lang?: string;
  required?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  const props = {
    value,
    lang,
    required,
    maxLength,
    placeholder,
    className: "bg-sheet",
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  };
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-semibold">
        {label}
        {required && <span aria-hidden> *</span>}
      </span>
      {multiline ? <Textarea rows={2} {...props} /> : <Input {...props} />}
    </label>
  );
}

/** One collapsible block of the review panel. */
export function PanelSection({
  title,
  icon,
  tone,
  open,
  onToggle,
  badge,
  children,
}: {
  title: string;
  icon: ReactNode;
  tone: string;
  open: boolean;
  onToggle: () => void;
  badge?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-border ${tone}`}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left font-bold"
        >
          <span aria-hidden className="shrink-0">
            {icon}
          </span>
          <span className="flex-1">{title}</span>
          {badge}
        </button>
      </h3>
      {open && (
        <div className="space-y-3 border-t border-border/60 bg-sheet/70 p-4">{children}</div>
      )}
    </section>
  );
}

export const FieldRow = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-3 sm:grid-cols-2">{children}</div>
);
