import type { ReactNode } from "react";
import { cn } from "./cn";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-4 py-8 text-center", className)}>
      {icon && (
        <span
          aria-hidden="true"
          className="bg-panel-2 text-ink-dim mb-1 grid size-12 place-items-center rounded-full [&_svg]:size-6"
        >
          {icon}
        </span>
      )}
      <p className="text-ink font-medium">{title}</p>
      {description && <p className="text-ink-dim max-w-sm text-sm">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
