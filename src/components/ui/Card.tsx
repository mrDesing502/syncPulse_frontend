import type { ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

export const cardClasses = "border-line bg-panel rounded-card border shadow-card";

export function Card({
  as: Tag = "div",
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: ElementType }) {
  return <Tag className={cn(cardClasses, "p-4 sm:p-5", className)} {...props} />;
}

/** Cabecera de tarjeta: icono, título (encabezado) y acción a la derecha. */
export function CardHeader({
  title,
  id,
  icon,
  action,
  level = 2,
  hideTitle = false,
}: {
  title: ReactNode;
  id?: string;
  icon?: ReactNode;
  action?: ReactNode;
  level?: 2 | 3;
  hideTitle?: boolean;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <Heading
        id={id}
        aria-hidden={hideTitle || undefined}
        className="flex items-center gap-2 text-base font-semibold"
      >
        {icon && (
          <span aria-hidden="true" className="text-accent [&_svg]:size-5">
            {icon}
          </span>
        )}
        {title}
      </Heading>
      {action}
    </div>
  );
}
