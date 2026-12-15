import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

export type AlertTone = "info" | "ok" | "warn" | "bad";

const tones: Record<AlertTone, { box: string; Icon: typeof Info }> = {
  info: { box: "border-accent/50 bg-accent/10 text-accent", Icon: Info },
  ok: { box: "border-status-ok/50 bg-status-ok/10 text-status-ok", Icon: CircleCheck },
  warn: { box: "border-status-warn/50 bg-status-warn/10 text-status-warn", Icon: TriangleAlert },
  bad: { box: "border-status-bad/50 bg-status-bad/10 text-status-bad", Icon: CircleAlert },
};

export function Alert({
  tone = "info",
  role,
  action,
  className,
  children,
}: {
  tone?: AlertTone;
  role?: "alert" | "status";
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const { box, Icon } = tones[tone];
  return (
    <div
      role={role}
      className={cn("flex items-start gap-3 rounded-lg border p-3 text-sm", box, className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}
