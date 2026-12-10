import { useState, type ReactNode } from "react";
import { Link, useOutletContext } from "react-router";
import { Lock } from "lucide-react";
import type { FinanceAccess, Money } from "~/lib/finance";
import { formatBdt, formatUsd } from "~/lib/finance";
import { cn } from "~/lib/utils";

/** What every finance page gets from the finance layout. */
export interface FinanceContext {
  access: FinanceAccess;
  canEdit: boolean;
  /** "/cpadmin/finance" or "/portal/finance": links stay in the area they started in. */
  base: string;
}

export function useFinance() {
  return useOutletContext<FinanceContext>();
}

/** BDT first, USD beside it, as the spreadsheet showed money. */
export function MoneyText({
  value,
  exact = false,
  className,
  stacked = false,
}: {
  value: Money;
  exact?: boolean;
  className?: string;
  stacked?: boolean;
}) {
  return (
    <span className={cn("tabular-nums", stacked ? "flex flex-col" : "whitespace-nowrap", className)}>
      <span className="text-white/90">{formatBdt(value.bdt, { exact })}</span>
      {!stacked && " "}
      <span className="text-xs text-white/45">{formatUsd(value.usd)}</span>
    </span>
  );
}

/** A figure with its label, for the rows of numbers on the overview. */
export function Figure({
  label,
  value,
  detail,
}: {
  label: string;
  value: Money;
  detail?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-card-bg p-4 min-w-0">
      <p className="text-xs text-white/50">{label}</p>
      <p className="mt-2 text-xl font-semibold text-white tracking-tight">
        {formatBdt(value.bdt)}
      </p>
      <p className="text-sm text-white/50">{formatUsd(value.usd)}</p>
      {detail && <div className="mt-2 text-xs text-white/40 leading-relaxed">{detail}</div>}
    </div>
  );
}

/** A panel whose chart can be swapped for the same numbers as a table. */
export function ChartPanel({
  title,
  meta,
  chart,
  table,
}: {
  title: string;
  meta?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="rounded-xl border border-white/10 bg-card-bg p-4 sm:p-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-sm font-medium text-white">{title}</h2>
        <div className="flex items-center gap-3">
          {meta && <div className="text-xs text-white/50">{meta}</div>}
          <div className="inline-flex rounded-md border border-white/10 p-0.5 text-xs" role="group" aria-label={`Show ${title} as`}>
            {(["Chart", "Table"] as const).map((label) => {
              const active = (label === "Table") === asTable;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAsTable(label === "Table")}
                  className={cn(
                    "rounded px-2 py-0.5 transition-colors",
                    active ? "bg-white/10 text-white" : "text-white/50 hover:text-white/80",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {asTable ? <div className="overflow-x-auto">{table}</div> : chart}
    </section>
  );
}

/** Shown instead of Finance to anyone without access. */
export function NoFinanceAccess({ isAdminArea, message }: { isAdminArea: boolean; message?: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-white/10 bg-card-bg p-6 text-center">
      <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-white/5">
        <Lock className="size-5 text-white/50" />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-white">You don't have access to Finance</h1>
      <p className="mt-2 text-sm text-white/55 leading-relaxed">
        {message && message !== "You don't have access to Finance." ? `${message} ` : ""}
        Finance is open only to the people an admin has given access to, admins included.
      </p>
      {isAdminArea ? (
        <p className="mt-3 text-sm text-white/55 leading-relaxed">
          To give yourself or someone else access, open{" "}
          <Link to="/cpadmin/people" className="text-primary-bright hover:underline">
            People
          </Link>
          , choose <span className="text-white/80">Edit</span> on a staff member and set{" "}
          <span className="text-white/80">Finance access</span>.
        </p>
      ) : (
        <p className="mt-3 text-sm text-white/55">Ask an admin if you need it.</p>
      )}
    </div>
  );
}
