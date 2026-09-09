"use client";

import type { ReactNode } from "react";
import { Copy, Plus, Save, Trash2 } from "lucide-react";
import { StatusBadge } from "../StatusBadge";
import { Button } from "../ui/Button";
import type { ActionPhase } from "@/lib/adminClient";

/**
 * Form primitives for the admin CRUD tabs.
 *
 * These lived at the bottom of AdminPanel.tsx as module-private helpers, which
 * is why nothing else could use them and ChurchOperationsPanel grew a second,
 * parallel field renderer (OperationField). Extracting them is what lets the
 * tab bodies move into their own files.
 *
 * They keep their original uncontrolled shape -- name + defaultValue, read back
 * via formValues() on submit -- because every admin form depends on it. What
 * changed is the styling: they now share the focus treatment used by
 * components/ui/Input rather than drawing only the outline ring.
 */

export function actionLabel(phase: ActionPhase, fallback: string) {
  if (phase === "saving") return "Saving...";
  if (phase === "saved") return "Saved successfully";
  if (phase === "failed") return fallback.startsWith("Delete") ? "Failed to delete" : "Failed to save";
  if (phase === "deleting") return "Deleting...";
  if (phase === "deleted") return "Deleted successfully";
  return fallback;
}

const control =
  "focus-ring font-sans-ui rounded-2xl border border-moss/15 bg-white/80 px-4 py-3 font-normal text-ink backdrop-blur " +
  "transition-[border-color,box-shadow,background-color] duration-200 ease-house " +
  "hover:border-moss/30 focus:border-brass/60 focus:bg-white focus:shadow-[0_0_0_4px_rgba(198,161,91,0.14)]";

const labelText = "mt-3 grid gap-1 text-sm font-semibold text-ink/70";

export function EditableList({
  title,
  onCreate,
  children,
  phase = "idle"
}: {
  title: string;
  onCreate: () => void;
  children: ReactNode;
  phase?: ActionPhase;
}) {
  const busy = phase === "saving" || phase === "deleting";
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-ink">{title}</h2>
        <Button disabled={busy} onClick={onCreate} className="w-full sm:w-auto">
          <Plus size={17} aria-hidden="true" /> {actionLabel(phase, "Add")}
        </Button>
      </div>
      {children}
    </section>
  );
}

export function FormHeader({
  title,
  status,
  onDelete,
  deletePhase = "idle"
}: {
  title: string;
  status: string;
  onDelete: () => void;
  deletePhase?: ActionPhase;
}) {
  const busy = deletePhase === "deleting";
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-xl font-bold text-ink">{title}</h3>
        <StatusBadge status={status} />
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onDelete}
        className="focus-ring font-sans-ui inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-2xl border border-clay/25 px-4 py-2 text-sm font-bold text-clay transition-[background-color,border-color,transform,opacity] duration-200 ease-house hover:-translate-y-0.5 hover:border-clay/50 hover:bg-clay/10 active:translate-y-0 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60 sm:w-auto"
      >
        <Trash2 size={15} aria-hidden="true" /> {actionLabel(deletePhase, "Delete")}
      </button>
    </div>
  );
}

export function Field({
  name,
  label,
  defaultValue,
  type = "text"
}: {
  name: string;
  label: string;
  defaultValue: string;
  type?: string;
}) {
  return (
    <label className={labelText}>
      {label}
      <input className={control} name={name} type={type} defaultValue={defaultValue} />
    </label>
  );
}

/**
 * A boolean the admin actually ticks.
 *
 * Every other boolean in this panel is a select of "true"/"false", which reads
 * as a setting you configure rather than one you switch. This is for the ones
 * that are plainly on or off.
 *
 * The label sits BESIDE the box, not above it -- the other primitives stack
 * because their controls are full width, and a checkbox that did the same would
 * read as a stray tick floating under a caption.
 *
 * Uncontrolled, like the rest, and read back by formValues() on submit. Note
 * what that means: an unchecked box is ABSENT from FormData entirely, so the
 * form's submit transform has to set the key unconditionally
 * (`values.thing === "on"`). A transform that only spreads `...values` would
 * save a tick and silently ignore an untick.
 */
export function Checkbox({
  name,
  label,
  defaultChecked,
  hint
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
  hint?: string;
}) {
  return (
    <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink/70">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="focus-ring h-5 w-5 shrink-0 cursor-pointer rounded-md border border-moss/30 accent-moss"
      />
      <span>
        {label}
        {hint && <span className="mt-0.5 block text-xs font-normal text-ink/50">{hint}</span>}
      </span>
    </label>
  );
}

export function TextArea({ name, label, defaultValue }: { name: string; label: string; defaultValue: string }) {
  return (
    <label className={labelText}>
      {label}
      <textarea className={`${control} min-h-28 leading-6`} name={name} defaultValue={defaultValue} />
    </label>
  );
}

/**
 * One select, not two.
 *
 * AdminPanel previously declared both `Select` and `SelectField` -- near
 * duplicates in the same file, differing only in whether option labels had
 * underscores replaced. `humanize` makes that a prop.
 */
export function Select({
  name,
  label,
  defaultValue,
  options,
  disabled = false,
  humanize = true,
  onChange
}: {
  name: string;
  label: string;
  defaultValue: string;
  options: string[];
  disabled?: boolean;
  humanize?: boolean;
  onChange?: (value: string) => void;
}) {
  return (
    <label className={labelText}>
      {label}
      <select
        className={`${control} cursor-pointer disabled:cursor-not-allowed disabled:opacity-60`}
        name={name}
        defaultValue={defaultValue}
        disabled={disabled}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {humanize ? option.replaceAll("_", " ") : option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SelectField(props: { name: string; label: string; defaultValue: string; options: string[] }) {
  return <Select {...props} humanize={false} />;
}

export function StatusSelect({ defaultValue }: { defaultValue: string }) {
  return <Select name="status" label="Status" defaultValue={defaultValue} options={["draft", "published", "hidden"]} />;
}

export function SaveButton({ phase = "idle" }: { phase?: ActionPhase }) {
  const busy = phase === "saving";
  return (
    <Button type="submit" variant="secondary" disabled={busy} className="mt-4 w-full sm:w-auto">
      <Save size={17} aria-hidden="true" /> {actionLabel(phase, "Save")}
    </Button>
  );
}

export function CopyButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button type="button" variant="ghost" onClick={onClick} className="mt-4">
      <Copy size={17} aria-hidden="true" /> {children}
    </Button>
  );
}
