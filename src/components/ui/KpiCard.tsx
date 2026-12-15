import type { ReactNode } from "react";
import { cn, toneText, type Tone } from "./cn";

/** Indicador para usar dentro de un `<dl>`: un solo `div` con `dt` (etiqueta) y `dd` (valor). */
export function KpiCard({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone?: Tone | undefined;
  icon?: ReactNode;
}) {
  return (
    <div className="border-line bg-panel rounded-card shadow-card border p-3">
      <dt className="text-ink-dim flex items-center gap-1.5 text-xs [&_svg]:size-4">
        {icon && <span aria-hidden="true">{icon}</span>}
        {label}
      </dt>
      <dd
        className={cn(
          "mt-1 font-mono text-2xl font-medium tabular-nums",
          tone ? toneText[tone] : "text-ink",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
