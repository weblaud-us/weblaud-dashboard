import { Link, useSearchParams } from "react-router";
import { CalendarOff } from "lucide-react";
import type { Route } from "./+types/overview";
import { readFinance } from "~/lib/finance.server";
import type { FinanceReport } from "~/lib/finance";
import { formatBdt, formatUsd } from "~/lib/finance";
import { Figure, useFinance } from "~/components/finance/shared";
import { CategoryChart, MonthChart } from "~/components/finance/charts";
import { cn } from "~/lib/utils";

export async function loader({ request }: Route.LoaderArgs) {
  const year = new URL(request.url).searchParams.get("year") ?? "";
  const query = /^\d{4}$/.test(year) ? `?year=${year}` : "";
  return { report: await readFinance<FinanceReport>(request, `/report${query}`) };
}

export default function FinanceOverview({ loaderData }: Route.ComponentProps) {
  const { report } = loaderData;
  const { base } = useFinance();
  const [params] = useSearchParams();
  const { now, flows } = report;
  const isAllTime = report.period === "all";
  const periodName = isAllTime ? "All time" : report.period;
  const choices = ["all", ...report.years];

  return (
    <div className="space-y-6">
      {/* Where things stand: never limited to the chosen year. */}
      <section className="rounded-xl border border-border bg-card shadow-surface p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr_1fr] lg:items-end">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Balance now</p>
            <p className="mt-2 text-4xl sm:text-5xl font-semibold text-foreground tracking-tight break-words">
              {formatBdt(now.balance.bdt)}
            </p>
            <p className="mt-1 text-base text-muted-foreground">{formatUsd(now.balance.usd)}</p>
            <p className="mt-3 text-xs text-muted-foreground leading-relaxed max-w-sm">
              Revenue, less expenses, less everything taken out. Money the company owes people
              is still in hand on top of this.
            </p>
          </div>
          <div className="min-w-0 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <p className="text-xs text-muted-foreground">Owed to people</p>
            <p className="mt-1 text-xl font-semibold text-foreground">{formatBdt(now.owed.bdt)}</p>
            <p className="text-sm text-muted-foreground">{formatUsd(now.owed.usd)}</p>
            <Link to={`${base}/balances`} className="mt-1 inline-block text-xs text-primary-bright hover:underline">
              Who is owed what
            </Link>
          </div>
          <div className="min-w-0 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <p className="text-xs text-muted-foreground">Should be in hand</p>
            <p className="mt-1 text-xl font-semibold text-foreground">{formatBdt(now.cash.bdt)}</p>
            <p className="text-sm text-muted-foreground">{formatUsd(now.cash.usd)}</p>
            <p className="mt-1 text-xs text-muted-foreground">Balance plus what is owed.</p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-medium text-foreground">{periodName}</h2>
        <nav aria-label="Period" className="flex flex-wrap gap-1 rounded-xl border border-border bg-card shadow-surface p-1">
          {choices.map((choice) => {
            const active = choice === report.period;
            const next = new URLSearchParams(params);
            if (choice === "all") next.delete("year");
            else next.set("year", choice);
            const qs = next.toString();
            return (
              <Link
                key={choice}
                to={qs ? `?${qs}` : "."}
                preventScrollReset
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center min-h-11 sm:min-h-9 rounded-md px-3 py-1 text-sm font-medium transition-colors",
                  active ? "bg-muted text-foreground" : "text-muted-foreground hover:text-ink-secondary",
                )}
              >
                {choice === "all" ? "All time" : choice}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <Figure
          label="Revenue"
          value={flows.revenue}
          detail={
            <>
              Client payments {formatBdt(flows.clientIncome.bdt)}
              <br />
              Partner contributions {formatBdt(flows.contributions.bdt)}
            </>
          }
        />
        <Figure label="Expenses" value={flows.expenses} />
        <Figure label="Net" value={flows.net} detail="Revenue less expenses." />
        <Figure
          label="Taken out"
          value={flows.takenOut}
          detail={
            <>
              Profit withdrawals {formatBdt(flows.withdrawals.bdt)}
              <br />
              Payments for work {formatBdt(flows.payouts.bdt)}
            </>
          }
        />
      </div>

      {report.undated > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] p-3 text-sm text-ink-secondary">
          <CalendarOff className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
          <p>
            {report.undated} {report.undated === 1 ? "entry has" : "entries have"} no date.{" "}
            {isAllTime
              ? "They count in the totals, but not in any month."
              : `They count in the balance, but not in ${report.period}.`}{" "}
            <Link to={`${base}/transactions?show=undated`} className="text-primary-bright hover:underline">
              Show them
            </Link>
          </p>
        </div>
      )}

      <div className="grid gap-6 @[880px]:grid-cols-[3fr_2fr] items-start">
        <MonthChart months={report.months} />
        <CategoryChart categories={report.categories} />
      </div>
    </div>
  );
}
