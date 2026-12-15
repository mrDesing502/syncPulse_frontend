import type { ReactNode } from "react";
import { cn } from "./cn";

export type BadgeTone = "ok" | "warn" | "bad" | "info" | "neutral";

const tones: Record<BadgeTone, string> = {
  ok: "border-status-ok/40 bg-status-ok/10 text-status-ok",
  warn: "border-status-warn/40 bg-status-warn/10 text-status-warn",
  bad: "border-status-bad/40 bg-status-bad/10 text-status-bad",
  info: "border-accent/40 bg-accent/10 text-accent",
  neutral: "border-line bg-panel-2 text-ink-dim",
};

export function Badge({
  tone = "neutral",
  icon,
  className,
  children,
}: {
  tone?: BadgeTone;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium [&_svg]:size-3.5",
        tones[tone],
        className,
      )}
    >
      {icon && <span aria-hidden="true">{icon}</span>}
      {children}
    </span>
  );
}
