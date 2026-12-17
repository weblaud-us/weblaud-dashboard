import type { FinanceReport, Money } from "~/lib/finance";
import { formatBdt, formatMonth, formatUsd } from "~/lib/finance";
import { ChartPanel, MoneyText } from "./shared";

/**
 * Two series, one hue each, checked with the dataviz validator against the
 * dark card surface (#0e0e0e): blue for money in, orange for money out.
 * Labels and values stay in text colours; the colour is on the marks only.
 */
const REVENUE = "bg-report-revenue";
const EXPENSES = "bg-report-cost";

const width = (value: number, max: number) => (max > 0 ? `${(Math.max(value, 0) / max) * 100}%` : "0%");

/** A bar grown from the left baseline: square there, rounded at the value end. */
function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  if (!(value > 0)) return <div className="h-2" />;
  return <div className={`h-2 rounded-r-[4px] ${color}`} style={{ width: width(value, max) }} />;
}

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block size-2.5 rounded-sm ${color}`} aria-hidden />
      {label}
    </span>
  );
}

function TipLine({ label, value }: { label: string; value: Money }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums text-right text-foreground">
        {formatBdt(value.bdt)} <span className="text-muted-foreground">{formatUsd(value.usd)}</span>
      </dd>
    </div>
  );
}

const signed = (bdt: number) => (bdt > 0.5 ? `+${formatBdt(bdt)}` : formatBdt(bdt));

/** Revenue against expenses, a pair of bars per month. */
export function MonthChart({ months }: { months: FinanceReport["months"] }) {
  // Undated entries aren't a month, and after the import they hold most of the
  // client income: as a bar they would squash every real month into a stub.
  const dated = months.filter((m) => m.month);
  const undated = months.find((m) => !m.month);
  const max = Math.max(0, ...dated.flatMap((m) => [m.revenue.bdt, m.expenses.bdt]));
  const label = (month: string | null) => (month ? formatMonth(month, { short: true }) : "No date");

  const chart = (
    <>
    <ol className="space-y-1">
      {dated.map((row) => (
        <li
          key={row.month ?? "undated"}
          tabIndex={0}
          className="group relative rounded-md px-2 py-1.5 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-1 focus-visible:ring-ring/50"
          aria-label={`${label(row.month)}: revenue ${formatBdt(row.revenue.bdt)}, expenses ${formatBdt(row.expenses.bdt)}, net ${formatBdt(row.net.bdt)}`}
        >
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-ink-secondary">{label(row.month)}</span>
            <span className="tabular-nums text-muted-foreground">
              <span className="sr-only">Net </span>
              {signed(row.net.bdt)}
            </span>
          </div>
          <div className="mt-1.5 space-y-0.5" aria-hidden>
            <Bar value={row.revenue.bdt} max={max} color={REVENUE} />
            <Bar value={row.expenses.bdt} max={max} color={EXPENSES} />
          </div>
          <dl className="pointer-events-none absolute max-w-full right-0 bottom-full z-10 mb-1 hidden w-72 space-y-1 rounded-lg border border-border bg-popover p-3 text-xs shadow-xl group-hover:block group-focus:block">
            <p className="mb-1 font-medium text-foreground">{label(row.month)}</p>
            <TipLine label="Revenue" value={row.revenue} />
            <TipLine label="Expenses" value={row.expenses} />
            <TipLine label="Net" value={row.net} />
            <TipLine label="Taken out" value={row.takenOut} />
          </dl>
        </li>
      ))}
    </ol>
    {undated && (
      <p className="mt-3 border-t border-border px-2 pt-3 text-xs text-muted-foreground leading-relaxed">
        Not shown, because it has no date: revenue {formatBdt(undated.revenue.bdt)}, expenses{" "}
        {formatBdt(undated.expenses.bdt)}, taken out {formatBdt(undated.takenOut.bdt)}.
      </p>
    )}
    </>
  );

  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-2 pr-4 font-medium">Month</th>
          <th className="py-2 pr-4 font-medium text-right">Revenue</th>
          <th className="py-2 pr-4 font-medium text-right">Expenses</th>
          <th className="py-2 pr-4 font-medium text-right">Net</th>
          <th className="py-2 font-medium text-right">Taken out</th>
        </tr>
      </thead>
      <tbody>
        {months.map((row) => (
          <tr key={row.month ?? "undated"} className="border-b border-border last:border-0">
            <td className="py-2 pr-4 text-ink-secondary whitespace-nowrap">{label(row.month)}</td>
            {[row.revenue, row.expenses, row.net, row.takenOut].map((value, i) => (
              <td key={i} className="py-2 pr-4 last:pr-0 text-right">
                <MoneyText value={value} stacked />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartPanel
      title="Month by month"
      meta={
        <span className="flex gap-3">
          <Swatch color={REVENUE} label="Revenue" />
          <Swatch color={EXPENSES} label="Expenses" />
        </span>
      }
      chart={
        months.length === 0 ? <p className="text-sm text-muted-foreground">Nothing in this period yet.</p> : chart
      }
      table={table}
    />
  );
}

/** Expenses by category, largest first. One series, so one colour and no legend. */
export function CategoryChart({ categories }: { categories: FinanceReport["categories"] }) {
  const max = Math.max(0, ...categories.map((c) => c.total.bdt));
  const percent = (share: number) => `${Math.round(share * 100)}%`;

  const chart =
    categories.length === 0 ? (
      <p className="text-sm text-muted-foreground">No expenses in this period.</p>
    ) : (
      <ol className="space-y-1">
        {categories.map((row) => (
          <li
            key={row.category}
            tabIndex={0}
            className="group relative rounded-md px-2 py-1.5 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-1 focus-visible:ring-ring/50"
            aria-label={`${row.category}: ${formatBdt(row.total.bdt)}, ${formatUsd(row.total.usd)}, ${percent(row.share)} of expenses`}
          >
            <dl className="pointer-events-none absolute max-w-full right-0 bottom-full z-10 mb-1 hidden w-64 space-y-1 rounded-lg border border-border bg-popover p-3 text-xs shadow-xl group-hover:block group-focus:block">
              <p className="mb-1 font-medium text-foreground">{row.category}</p>
              <TipLine label="Spent" value={row.total} />
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Share of expenses</dt>
                <dd className="tabular-nums text-foreground">{percent(row.share)}</dd>
              </div>
            </dl>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="text-ink-secondary truncate">{row.category}</span>
              <span className="tabular-nums text-ink-secondary shrink-0">{formatBdt(row.total.bdt)}</span>
            </div>
            <div className="mt-1.5" aria-hidden>
              <Bar value={row.total.bdt} max={max} color={EXPENSES} />
            </div>
          </li>
        ))}
      </ol>
    );

  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-2 pr-4 font-medium">Category</th>
          <th className="py-2 pr-4 font-medium text-right">Spent</th>
          <th className="py-2 font-medium text-right">Share</th>
        </tr>
      </thead>
      <tbody>
        {categories.map((row) => (
          <tr key={row.category} className="border-b border-border last:border-0">
            <td className="py-2 pr-4 text-ink-secondary">{row.category}</td>
            <td className="py-2 pr-4 text-right">
              <MoneyText value={row.total} stacked />
            </td>
            <td className="py-2 text-right tabular-nums text-ink-secondary">{percent(row.share)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return <ChartPanel title="Expenses by category" chart={chart} table={table} />;
}
