import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import { cn } from "~/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: LucideIcon;
  to?: string;
  accent?: boolean;
}

export function StatCard({ label, value, icon: Icon, to, accent }: StatCardProps) {
  const content = (linked: boolean) => (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-border bg-card shadow-surface p-4 transition-colors",
        linked
          ? "group-hover:border-primary/40 group-hover:bg-secondary"
          : "hover:border-primary/40 hover:bg-secondary",
      )}
    >
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors",
          accent
            ? "bg-primary/15 text-primary"
            : cn("bg-muted text-ink-secondary", linked && "group-hover:text-primary"),
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-semibold text-foreground leading-none tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground mt-1.5">{label}</p>
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="group block">
        {content(true)}
      </Link>
    );
  }
  return content(false);
}
