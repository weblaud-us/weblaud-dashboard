import { useEffect, useState } from "react";
import { Form, Link, useSearchParams } from "react-router";
import { ArrowDownLeft, ArrowUpRight, CircleAlert, ReceiptText, Undo2 } from "lucide-react";
import type { Route } from "./+types/overview";
import { readFinance } from "~/lib/finance.server";
import {
  formatBdt,
  formatUsd,
  formatMonth,
  formatWhen,
  formatAmount,
  TYPE_LABEL,
  type EntryList,
  type FinanceReport,
  type FinanceSettings,
} from "~/lib/finance";
import type { ReportArchive } from "~/lib/finance-reports";
import { LatestReport } from "~/components/finance/latest-report";
import { EntryFormDialog, type EntryFormMode } from "~/components/finance/entry-form";
import { Figure, useFinance } from "~/components/finance/shared";
import { CategoryChart, MonthChart } from "~/components/finance/charts";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";

export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const period = params.get("period") || params.get("year") || "";
  const query = new URLSearchParams();
  if (/^\d{4}$/.test(period)) query.set("year", period);
  else if (/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) query.set("month", period);
  else if (period !== "all")
    for (const key of ["from", "to"]) {
      const value = params.get(key);
      if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) query.set(key, value);
    }
  const [report, settings, archive, recent] = await Promise.all([
    readFinance<FinanceReport>(request, "/report?" + query),
    readFinance<FinanceSettings>(request, "/settings"),
    readFinance<ReportArchive>(request, "/reports"),
    readFinance<EntryList>(request, "/entries?limit=5"),
  ]);
  return { report, settings, archive, recent };
}

const quickActions = [
  ["income", "Client payment", ArrowDownLeft],
  ["expense", "Expense", ReceiptText],
  ["withdrawal", "Withdrawal", ArrowUpRight],
  ["reimbursement", "Reimbursement", Undo2],
] as const;
const amount = (n: number) => formatBdt(n, { exact: true });

export default function FinanceOverview({ loaderData }: Route.ComponentProps) {
  const { report, settings, archive, recent } = loaderData;
  const { base, canEdit } = useFinance();
  const { now, flows, period } = report;
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState<EntryFormMode | null>(null);
  const [custom, setCustom] = useState(period === "custom");
  const [from, setFrom] = useState(params.get("from") ?? "");
  useEffect(() => {
    setCustom(period === "custom");
    setFrom(params.get("from") ?? "");
  }, [params, period]);
  const periodLabel =
    period === "all"
      ? "All time"
      : period === "custom"
        ? "Selected dates"
        : period.length === 7
          ? formatMonth(period)
          : period;
  const drafts = archive.items.filter((item) => item.hasDraft);
  const needsRevision = archive.items.filter((item) => item.stale && !item.hasDraft);
  return (
    <div className="space-y-5">
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          {quickActions.map(([type, label, Icon], i) => (
            <Button
              key={type}
              variant={i === 0 ? "default" : "outline"}
              onClick={() => setForm({ kind: "add", type })}
            >
              <Icon aria-hidden size={16} />
              {label}
            </Button>
          ))}
          <EntryFormDialog
            mode={form}
            settings={settings}
            onClose={() => setForm(null)}
            action={base + "/transactions"}
          />
        </div>
      )}
      {!report.entryCount ? (
        <section className="rounded-xl border bg-card p-6">
          <h2 className="font-semibold">No financial records yet</h2>
          <p className="my-2 text-sm text-muted-foreground">
            {canEdit
              ? "Import the existing workbook before recording new entries, or set the exchange rate and record your first transaction."
              : "Balances will appear once a partner admin records the first transaction."}
          </p>
          {canEdit && (
            <Link className="text-sm text-primary-bright hover:underline" to={base + "/settings"}>
              Set up Finance
            </Link>
          )}
        </section>
      ) : (
        <>
          <section className="grid gap-5 rounded-xl border bg-card p-5 shadow-surface sm:p-6 lg:grid-cols-[1.4fr_1fr_1fr] lg:items-center">
            <div className="min-w-0">
              <h2 className="text-sm text-muted-foreground">Available balance</h2>
              <p className="mt-2 break-words text-3xl xl:text-4xl font-semibold tracking-tight tabular-nums">
                {amount(now.balance.bdt)}
              </p>
              <p className="mt-1 text-muted-foreground tabular-nums">{formatUsd(now.balance.usd)}</p>
              <Link
                to={base + "/fund"}
                className="mt-3 inline-flex text-sm text-primary-bright hover:underline"
              >
                View company fund
              </Link>
            </div>
            {(
              [
                ["Owed to people", now.owed, "Review balances"],
                ["Expected cash in hand", now.cash, "Available balance plus reimbursements owed."],
              ] as const
            ).map(([label, money, note], i) => (
              <div key={label} className="min-w-0 border-t pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
                <h2 className="text-sm text-muted-foreground">{label}</h2>
                <p className="mt-1 text-xl font-semibold tabular-nums">{amount(money.bdt)}</p>
                <p className="text-sm text-muted-foreground tabular-nums">{formatUsd(money.usd)}</p>
                {i === 0 ? (
                  <Link
                    className="mt-2 inline-block text-xs text-primary-bright hover:underline"
                    to={base + "/balances"}
                  >
                    {note}
                  </Link>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">{note}</p>
                )}
              </div>
            ))}
          </section>
          {report.reviewCount > 0 && (
            <div className="flex gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden />
              <div className="min-w-0 text-sm">
                <Link className="font-semibold hover:underline" to={base + "/transactions?show=review"}>
                  {report.reviewCount} {report.reviewCount === 1 ? "entry needs" : "entries need"} review
                </Link>
                <p className="mt-1 text-muted-foreground">
                  {[
                    report.undated > 0 && `${report.undated} without a month`,
                    report.reviewCount > report.undated &&
                      `${report.reviewCount - report.undated} with an inferred payer`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  . {report.undated > 0 && "Undated entries count toward all-time totals only."}
                </p>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">{periodLabel}</h2>
            <Form
              key={params.toString()}
              method="get"
              preventScrollReset
              className="flex flex-wrap items-center gap-2"
            >
              <Select
                name="period"
                aria-label="Reporting period"
                className="w-auto max-w-full"
                defaultValue={period}
                onChange={(e) => {
                  const selected = e.target.value;
                  setCustom(selected === "custom");
                  if (selected !== "custom")
                    setParams(selected === "all" ? {} : { period: selected }, { preventScrollReset: true });
                }}
              >
                <option value="all">All time</option>
                <option value="custom">Custom dates</option>
                {report.years.map((year) => (
                  <optgroup key={year} label={year}>
                    <option value={year}>All of {year}</option>
                    {Array.from({ length: 12 }, (_, i) => year + "-" + String(12 - i).padStart(2, "0")).map(
                      (m) => (
                        <option value={m} key={m}>
                          {formatMonth(m)}
                        </option>
                      ),
                    )}
                  </optgroup>
                ))}
              </Select>
              {custom && (
                <>
                  <Input
                    type="date"
                    className="w-auto"
                    aria-label="From"
                    required
                    name="from"
                    defaultValue={params.get("from") ?? ""}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                  <Input
                    type="date"
                    className="w-auto"
                    aria-label="Through"
                    required
                    name="to"
                    min={from}
                    defaultValue={params.get("to") ?? ""}
                  />
                  <Button variant="outline">Apply</Button>
                </>
              )}
            </Form>
          </div>
          {period === "custom" && (
            <p className="text-xs text-muted-foreground">
              Records with only a month appear when the entire month is included.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Figure
              label="Fund revenue"
              value={flows.revenue}
              detail={
                <>
                  Client payments {amount(flows.clientIncome.bdt)}
                  <br />
                  Contributions {amount(flows.contributions.bdt)}
                </>
              }
            />
            <Figure
              label="Expenses"
              value={flows.expenses}
              detail="Costs covered by the company and individuals."
            />
            <Figure label="Net fund" value={flows.net} detail="Fund revenue less expenses." />
            <Figure
              label="Taken out"
              value={flows.takenOut}
              detail={
                <>
                  Profit withdrawals {amount(flows.withdrawals.bdt)}
                  <br />
                  Work payments {amount(flows.payouts.bdt)}
                </>
              }
            />
          </div>
          <section className="rounded-xl border bg-card shadow-surface p-5 flex flex-wrap justify-between items-center gap-3">
            <div>
              <h3 className="font-semibold">Operating result</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Client payments less expenses and work payments.
              </p>
            </div>
            <div className="tabular-nums sm:text-right">
              <p className="text-2xl font-semibold">{amount(flows.operating.bdt)}</p>
              <p className="text-sm text-muted-foreground">{formatUsd(flows.operating.usd)}</p>
            </div>
          </section>
          <div className="grid gap-5 @[880px]:grid-cols-[3fr_2fr] items-start">
            <MonthChart months={report.months} />
            <CategoryChart categories={report.categories} />
          </div>
        </>
      )}
      <LatestReport items={archive.items} base={base} />
      {canEdit && (drafts.length > 0 || needsRevision.length > 0) && (
        <Link
          className="block text-sm font-medium text-primary-bright hover:underline"
          to={base + "/reports"}
        >
          {[
            drafts.length > 0 && `${drafts.length} monthly ${drafts.length === 1 ? "draft" : "drafts"}`,
            needsRevision.length > 0 &&
              `${needsRevision.length} published ${needsRevision.length === 1 ? "month" : "months"} with later changes`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Link>
      )}
      {recent.items.length > 0 && (
        <section className="rounded-xl border bg-card shadow-surface">
          <div className="flex flex-wrap justify-between gap-2 p-4">
            <h2 className="font-semibold">Latest transactions</h2>
            <Link className="text-sm text-primary-bright hover:underline" to={base + "/transactions"}>
              All transactions
            </Link>
          </div>
          {recent.items.map((e) => (
            <Link
              key={e._id}
              to={base + "/transactions/" + e._id}
              className="flex justify-between gap-4 border-t p-4 hover:bg-muted text-sm"
            >
              <div className="min-w-0 break-words">
                {e.description}
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatWhen(e)} · {TYPE_LABEL[e.type]}
                </p>
              </div>
              <span className="shrink-0 tabular-nums font-medium">{formatAmount(e.amount, e.currency)}</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
