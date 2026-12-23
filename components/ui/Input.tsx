import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Field primitives.
 *
 * The admin had two parallel systems for this -- Field/Select/TextArea/
 * SelectField in AdminPanel and OperationField in ChurchOperationsPanel -- with
 * Select and SelectField being duplicates of each other inside a single file.
 * These replace both. The visible change over the originals is a real focus
 * state: previously focus only drew the outline ring and the control itself
 * never responded.
 */
const control =
  "focus-ring font-sans-ui min-h-11 w-full rounded-2xl border border-moss/15 bg-white/80 px-4 py-3 text-sm text-ink " +
  "backdrop-blur transition-[border-color,box-shadow,background-color] duration-200 ease-house " +
  "placeholder:text-ink/60 hover:border-moss/30 " +
  "focus:border-brass/60 focus:bg-white focus:shadow-[0_0_0_4px_rgba(198,161,91,0.14)] " +
  "disabled:cursor-not-allowed disabled:opacity-60";

function Label({ label, hint, children }: { label?: string; hint?: string; children: ReactNode }) {
  if (!label) return <>{children}</>;
  return (
    <label className="grid gap-1.5">
      {/* 55% and 50% ink measured 4.0:1 and 3.4:1 on white, under AA for a
          12px label. 65% and 60% pass without changing the muted look. */}
      <span className="font-sans-ui text-xs font-bold uppercase tracking-[0.14em] text-ink/65">{label}</span>
      {children}
      {hint && <span className="font-sans-ui text-xs text-ink/60">{hint}</span>}
    </label>
  );
}

type InputProps = { label?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>;

export function Input({ label, hint, className, ...rest }: InputProps) {
  return (
    <Label label={label} hint={hint}>
      <input className={cn(control, className)} {...rest} />
    </Label>
  );
}

type TextAreaProps = { label?: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>;

export function TextArea({ label, hint, className, ...rest }: TextAreaProps) {
  return (
    <Label label={label} hint={hint}>
      <textarea className={cn(control, "min-h-28 leading-6", className)} {...rest} />
    </Label>
  );
}

type SelectProps = {
  label?: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
} & SelectHTMLAttributes<HTMLSelectElement>;

export function Select({ label, hint, options, placeholder, className, ...rest }: SelectProps) {
  return (
    <Label label={label} hint={hint}>
      <select className={cn(control, "cursor-pointer", className)} {...rest}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Label>
  );
}
