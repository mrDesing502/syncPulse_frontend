import { useId, type InputHTMLAttributes } from "react";
import { cn } from "./cn";

export const fieldClasses =
  "border-line bg-surface text-ink placeholder:text-ink-dim/70 focus-visible:border-accent min-h-11 w-full rounded-lg border px-3 text-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-status-bad";

/** Campo con etiqueta visible, ayuda y error junto al control. */
export function TextField({
  label,
  hint,
  error,
  mono = true,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string | undefined;
  error?: string | null | undefined;
  mono?: boolean;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");
  return (
    <div className="grid gap-1.5 text-sm">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(fieldClasses, mono && "font-mono", className)}
        {...props}
      />
      {hint && (
        <span id={hintId} className="text-ink-dim text-xs">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} role="alert" className="text-status-bad text-xs">
          {error}
        </span>
      )}
    </div>
  );
}
