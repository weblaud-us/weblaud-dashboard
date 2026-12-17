import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

interface PanelProps {
  title?: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Panel({ title, meta, children, className, bodyClassName }: PanelProps) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card p-4 sm:p-5 shadow-surface", className)}>
      {(title || meta) && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          {title && <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>}
          {meta && <div className="text-xs text-muted-foreground">{meta}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}