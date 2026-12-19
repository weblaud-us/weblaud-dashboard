import { useEffect, useState } from "react";
import { Form, Link, useFetcher, useNavigation, useSearchParams, useSubmit } from "react-router";
import { Download, Plus, ReceiptText, Search, X } from "lucide-react";
import { toast } from "sonner";
import type { Route } from "./+types/transactions";
import { answer, createEntry, readFinance, refused, writeFinance } from "~/lib/finance.server";
import type { EntryList, FinanceEntry, FinanceReport, FinanceSettings } from "~/lib/finance";
import {
  ENTRY_FILTERS,
  ENTRY_TYPES,
  entryQuery,
  formatAmount,
  formatBdt,
  formatMonth,
  formatUsd,
  formatWhen,
  isMoneyIn,
  readNumber,
  TYPE_LABEL,
} from "~/lib/finance";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { requestPageUrl } from "~/lib/request-url";
import { useFinance } from "~/components/finance/shared";
import { EntryFormDialog, type EntryFormMode } from "~/components/finance/entry-form";
import { AdminPagination } from "~/components/admin/pagination";
import { EmptyState } from "~/components/admin/empty-state";
import { Button, buttonVariants } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { cn } from "~/lib/utils";

export async function loader({ request }: Route.LoaderArgs) {
  const url = requestPageUrl(request);
  const { page, limit } = readPageParams(url);
  const [list, settings, report] = await Promise.all([
    readFinance<EntryList>(request, `/entries?${entryQuery(url.searchParams, { page, limit })}`),
    readFinance<FinanceSettings>(request, "/settings"),
    // For the period filter: the years and months that have entries.
    readFinance<FinanceReport>(request, "/report"),
  ]);
  redirectPastLastPage(url, list.meta);
  const months = report.months.flatMap((m) => (m.month ? [m.month] : []));
  return { list, settings, years: report.years, months };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = form.get("intent");
  if (intent === "create") return answer(createEntry(request, form));
  if (intent === "set-rate") {
    const defaultRate = readNumber(form.get("defaultRate"));
    if (!(defaultRate > 0)) return answer(refused("Enter how many BDT one USD costs, such as 123."));
    return answer(writeFinance(request, "PATCH", "/settings", { defaultRate }));
  }
  return answer(refused("Unknown action."));
}

export default function FinanceTransactions({ loaderData }: Route.ComponentProps) {
  const { list, settings, years, months } = loaderData;
  const { base, canEdit } = useFinance();
  const [params] = useSearchParams();
  const submit = useSubmit();
  const navigation = useNavigation();
  const [form, setForm] = useState<EntryFormMode | null>(null);
  const [isEditingRate, setIsEditingRate] = useState(false);

  const show = params.get("show") ?? "";
  const [from, setFrom] = useState(params.get("from") ?? "");
  useEffect(() => setFrom(params.get("from") ?? ""), [params]);
  const isFiltered = ENTRY_FILTERS.some((name) => params.get(name)?.trim());
  // Only filled-in filters go in the URL, and a new filter starts at page 1.
  const apply = (form: HTMLFormElement) => {
    if (!form.reportValidity()) return;
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      if (String(value).trim()) next.set(name, String(value).trim());
    }
    submit(next, { method: "get", preventScrollReset: true });
  };
  const exportQuery = entryQuery(params);
  const isLoading =
    navigation.state === "loading" && navigation.location?.pathname === `${base}/transactions`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {canEdit && settings.defaultRate ? (
            <>
              New entries start at{" "}
              <span className="text-ink-secondary tabular-nums">{settings.defaultRate} BDT per USD</span>.{" "}
              <button
                type="button"
                onClick={() => setIsEditingRate(true)}
                className="text-primary-bright hover:underline"
              >
                Change
              </button>
            </>
          ) : (
            "Every entry, newest first."
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={`${base}/export${exportQuery ? `?${exportQuery}` : ""}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 sm:min-h-8")}
            download
          >
            <Download className="size-3.5" />
            Export CSV
          </a>
          {canEdit && (
            <Button size="sm" onClick={() => setForm({ kind: "add" })}>
              <Plus className="size-4" />
              Add entry
            </Button>
          )}
        </div>
      </div>

      {show === "review" && (
        <div className="rounded-lg border border-amber-400/25 bg-amber-400/5 p-4 text-sm">
          <h2 className="font-medium">Entries needing review</h2>
          <p className="mt-1 text-muted-foreground">
            {canEdit ? "Open a transaction to assign its month or verify the payer. " : ""}Unresolved records
            prevent publication of affected monthly reports.
          </p>
        </div>
      )}
      <Form
        key={params.toString()}
        method="get"
        role="search"
        aria-label="Filter transactions"
        onSubmit={(e) => {
          e.preventDefault();
          apply(e.currentTarget);
        }}
        onChange={(e) => {
          // Text is sent on Enter, every select straight away.
          if ((e.target as HTMLElement).tagName === "SELECT") apply(e.currentTarget);
        }}
        className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-card shadow-surface p-3 @[960px]:grid-cols-[1.5fr_repeat(5,1fr)]"
      >
        <input type="hidden" name="limit" value={params.get("limit") ?? ""} />
        <div className="relative col-span-2 @[960px]:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            type="search"
            aria-label="Search descriptions, clients and notes"
            placeholder="Search…"
            defaultValue={params.get("q") ?? ""}
            key={params.get("q") ?? ""}
            className="py-2 pl-9"
          />
        </div>
        <FilterSelect name="type" label="Type" value={params.get("type")}>
          {ENTRY_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect name="category" label="Category" value={params.get("category")}>
          {settings.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect name="person" label="Person" value={params.get("person")}>
          <option value="company">Paid by the company</option>
          {settings.people.map((p) => (
            <option key={p._id} value={p._id}>
              {p.name}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect name="period" label="Period" value={params.get("period")}>
          {years.map((year) => (
            <optgroup key={year} label={year}>
              <option value={year}>All of {year}</option>
              {months
                .filter((m) => m.startsWith(year))
                .reverse()
                .map((m) => (
                  <option key={m} value={m}>
                    {formatMonth(m)}
                  </option>
                ))}
            </optgroup>
          ))}
        </FilterSelect>
        <FilterSelect
          name="show"
          label="Show"
          value={show}
          empty="Current entries"
          className="col-span-2 lg:col-span-1"
        >
          <option value="review">Needs review</option>
          <option value="undated">Without a date</option>
          <option value="deleted">Deleted</option>
        </FilterSelect>
        <div className="col-span-full flex flex-wrap items-end gap-3">
          <label className="min-w-0 text-xs text-muted-foreground">
            From
            <Input
              type="date"
              name="from"
              onChange={(event) => setFrom(event.target.value)}
              className="mt-1"
              defaultValue={params.get("from") ?? ""}
            />
          </label>
          <label className="min-w-0 text-xs text-muted-foreground">
            Through
            <Input type="date" name="to" min={from} className="mt-1" defaultValue={params.get("to") ?? ""} />
          </label>
          <Button size="sm" variant="outline" type="submit">
            Apply filters
          </Button>
          {(params.get("from") || params.get("to")) && (
            <span className="text-xs text-muted-foreground">
              Month-only records appear for fully included months.
            </span>
          )}
        </div>
      </Form>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-sm">
        <p className="text-muted-foreground">
          {list.meta.total} {list.meta.total === 1 ? "entry" : "entries"}
          {isFiltered && (
            <>
              {" · "}
              <Link to="." className="inline-flex items-center gap-1 text-primary-bright hover:underline">
                <X className="size-3.5" />
                Clear filters
              </Link>
            </>
          )}
        </p>
        {show !== "deleted" && list.meta.total > 0 && (
          <p className="text-muted-foreground tabular-nums">
            In <span className="text-foreground">{formatBdt(list.totals.in.bdt)}</span>{" "}
            <span className="text-muted-foreground">{formatUsd(list.totals.in.usd)}</span>
            <span className="mx-2 text-muted-foreground">·</span>
            Out <span className="text-foreground">{formatBdt(list.totals.out.bdt)}</span>{" "}
            <span className="text-muted-foreground">{formatUsd(list.totals.out.usd)}</span>
          </p>
        )}
      </div>

      <div
        className={cn(
          "rounded-xl border border-border bg-card shadow-surface overflow-hidden transition-opacity",
          isLoading && "opacity-60",
        )}
      >
        {list.items.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={isFiltered ? "Nothing matches these filters" : "No entries yet"}
            description={
              isFiltered
                ? "Try another period or clear the filters."
                : canEdit
                  ? "Choose Add entry to record the first transaction. For a historical migration, import the workbook before adding entries."
                  : "Entries will show here once someone adds them."
            }
          />
        ) : (
          <EntryRows entries={list.items} base={base} deleted={show === "deleted"} />
        )}
      </div>

      <AdminPagination meta={list.meta} noun="entries" />

      {canEdit && <EntryFormDialog mode={form} settings={settings} onClose={() => setForm(null)} />}
      {canEdit && (
        <RateDialog
          open={isEditingRate}
          rate={settings.defaultRate}
          onClose={() => setIsEditingRate(false)}
        />
      )}
    </div>
  );
}

function FilterSelect({
  name,
  label,
  value,
  empty,
  children,
  className,
}: {
  name: string;
  label: string;
  value: string | null;
  empty?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Select
      name={name}
      aria-label={label}
      defaultValue={value ?? ""}
      key={value ?? ""}
      className={cn("py-2", className)}
    >
      <option value="">{empty ?? `Any ${label.toLowerCase()}`}</option>
      {children}
    </Select>
  );
}

/** A table from md up; a list of cards below, so nothing scrolls sideways on a phone. */
function EntryRows({ entries, base, deleted }: { entries: FinanceEntry[]; base: string; deleted: boolean }) {
  const who = (entry: FinanceEntry) =>
    entry.clientSource || entry.person?.name || (entry.type === "expense" ? "Company" : "—");
  const amount = (entry: FinanceEntry) =>
    `${isMoneyIn(entry.type) ? "+" : "−"}${formatAmount(entry.amount, entry.currency)}`;

  return (
    <>
      <ul className="divide-y divide-border @[800px]:hidden">
        {entries.map((entry) => (
          <li key={entry._id}>
            <Link to={`${base}/transactions/${entry._id}`} className="block px-4 py-3 hover:bg-muted">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 text-sm text-foreground">
                  {entry.description}
                  {entry.payerReviewRequired && (
                    <span className="ml-2 text-xs text-warning-ink">Confirm payer</span>
                  )}
                  {entry.source && <span className="ml-2 text-xs text-primary">Payroll</span>}
                </p>
                <p className="max-w-[48%] text-right text-sm tabular-nums text-foreground">{amount(entry)}</p>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatWhen(entry)} · {TYPE_LABEL[entry.type]}
                {entry.category && ` · ${entry.category}`} · {who(entry)}
              </p>
              {deleted && entry.deleteReason && (
                <p className="mt-1 text-xs text-danger-ink">Deleted: {entry.deleteReason}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>

      <table className="hidden w-full text-sm @[800px]:table">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="px-4 py-2.5 font-medium">Date</th>
            <th className="px-2 py-2.5 font-medium">Description</th>
            <th className="px-2 py-2.5 font-medium">Type</th>
            <th className="px-2 py-2.5 font-medium">Person</th>
            <th className="px-2 py-2.5 font-medium text-right">Amount</th>
            <th className="px-4 py-2.5 font-medium text-right">In BDT / USD</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry._id} className="border-b border-border last:border-0 hover:bg-muted">
              <td className="px-4 py-2.5 whitespace-nowrap text-ink-secondary">{formatWhen(entry)}</td>
              <td className="px-2 py-2.5 max-w-[22rem]">
                <Link
                  to={`${base}/transactions/${entry._id}`}
                  className="text-foreground hover:text-primary-bright transition-colors"
                >
                  {entry.description}
                  {entry.payerReviewRequired && (
                    <span className="ml-2 text-xs text-warning-ink">Confirm payer</span>
                  )}
                  {entry.source && <span className="ml-2 text-xs text-primary">Payroll</span>}
                </Link>
                {(entry.note || (deleted && entry.deleteReason)) && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {deleted && entry.deleteReason ? `Deleted: ${entry.deleteReason}` : entry.note}
                  </p>
                )}
              </td>
              <td className="px-2 py-2.5 text-ink-secondary">
                {TYPE_LABEL[entry.type]}
                {entry.category && <p className="text-xs text-muted-foreground">{entry.category}</p>}
              </td>
              <td className="px-2 py-2.5 whitespace-nowrap text-ink-secondary">{who(entry)}</td>
              <td className="px-2 py-2.5 whitespace-nowrap text-right tabular-nums text-foreground">
                {amount(entry)}
              </td>
              <td className="px-4 py-2.5 whitespace-nowrap text-right tabular-nums">
                <span className="text-ink-secondary">{formatBdt(entry.value.bdt)}</span>
                <span className="block text-xs text-muted-foreground">{formatUsd(entry.value.usd)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function RateDialog({ open, rate, onClose }: { open: boolean; rate: number | null; onClose: () => void }) {
  const fetcher = useFetcher<typeof action>();
  const isSaving = fetcher.state !== "idle";
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      toast.success("Exchange rate saved");
      onClose();
    }
  }, [fetcher.state, fetcher.data, onClose]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <fetcher.Form method="post" className="space-y-4">
          <DialogHeader>
            <DialogTitle>Exchange rate for new entries</DialogTitle>
            <DialogDescription>
              New entries start with this rate. Entries already saved keep their own, so their totals don't
              move.
            </DialogDescription>
          </DialogHeader>
          <input type="hidden" name="intent" value="set-rate" />
          <div className="space-y-2">
            <Label htmlFor="default-rate">BDT per USD</Label>
            <Input
              id="default-rate"
              name="defaultRate"
              inputMode="decimal"
              required
              defaultValue={rate ?? ""}
            />
          </div>
          {fetcher.data && !fetcher.data.ok && (
            <p role="alert" className="text-sm text-danger-ink">
              {fetcher.data.error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save rate"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}
