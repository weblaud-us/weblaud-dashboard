import { useEffect, useState } from "react";
import { Link, useFetcher } from "react-router";
import { Plus, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import type { Route } from "./+types/fund";
import { answer, readFinance, refused, writeFinance } from "~/lib/finance.server";
import { ENTRY_TYPES, formatAmount, formatMonth, formatWhen, readNumber, TYPE_LABEL } from "~/lib/finance";
import type { FinanceSettings } from "~/lib/finance";
import { FUND_KINDS, type FundEntry, type FundItem, type CompanyFund } from "~/lib/finance-fund";
import { Figure, MoneyText, useFinance } from "~/components/finance/shared";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";

export async function loader({ request }: Route.LoaderArgs) {
  const [fund, settings] = await Promise.all([
    readFinance<CompanyFund>(request, "/fund"),
    readFinance<FinanceSettings>(request, "/settings"),
  ]);
  const month = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  return { fund, settings, month };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const get = (key: string) => String(form.get(key) ?? "").trim();
  if (get("operation") === "create") {
    const note = get("kind") === "note";
    const amount = readNumber(form.get("amount"));
    const rate = readNumber(form.get("rate"));
    if (!(amount > 0) && !note) return answer(refused("Enter a positive amount."));
    if (!(rate >= 1) && !note) return answer(refused("Enter the BDT value of one USD."));
    return answer(
      writeFinance(request, "POST", "/fund/obligations", {
        kind: get("kind"),
        description: get("description"),
        month: get("month"),
        person: get("person") || undefined,
        amount: note ? 0 : amount,
        currency: note ? "BDT" : get("currency"),
        rate: note ? 1 : rate,
        note: get("note"),
      }),
    );
  }
  const id = get("id");
  if (!/^[a-f\d]{24}$/i.test(id)) return answer(refused("Choose a fund item."));
  return answer(
    writeFinance(request, "POST", `/fund/obligations/${id}/settle`, {
      operation: get("operation"),
      payment: get("payment") || undefined,
      version: readNumber(form.get("version")),
      reason: get("reason") || undefined,
      month: get("month") || undefined,
    }),
  );
}

type Edit =
  | { operation: "create" }
  | {
      operation: "link" | "unlink" | "close" | "reopen";
      item: FundItem;
      payment?: string;
    };

const actions = {
  create: "Add fund item",
  link: "Link payment",
  unlink: "Remove payment link",
  close: "Close without payment",
  reopen: "Reopen item",
};

export default function FundPage({ loaderData }: Pick<Route.ComponentProps, "loaderData">) {
  const { fund, settings, month } = loaderData;
  const { canEdit, base } = useFinance();
  const [edit, setEdit] = useState<Edit | null>(null);
  const [show, setShow] = useState("all");
  const people = new Map(settings.people.map((person) => [person._id, person.name]));
  const entries = new Map(fund.rows.map((entry) => [entry._id, entry]));
  const items = fund.obligations.filter((item) => show === "all" || item.settled === (show === "closed"));
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Figure label="Available balance" value={fund.balance} detail="After costs and distributions" />
        <Figure
          label="Expected cash in hand"
          value={fund.cash}
          detail="Includes money reserved for repayments"
        />
        <Figure
          label="Contributions due"
          value={fund.contributionsDue}
          detail="Unpaid amounts owed to the company"
        />
        <Figure label="Advances to repay" value={fund.advancesDue} detail="Open advances tracked below" />
      </div>
      <section className="rounded-xl border bg-card shadow-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="max-w-xl">
            <h2 className="font-semibold">Obligations and notes</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Only transactions affect the balance. Link a recorded payment to settle an obligation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Filter fund items"
              value={show}
              className="w-auto min-h-11 sm:min-h-9"
              onChange={(e) => setShow(e.target.value)}
            >
              <option value="all">All items</option>
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </Select>
            {canEdit && (
              <Button className="min-h-11 sm:min-h-9" onClick={() => setEdit({ operation: "create" })}>
                <Plus /> Add fund item
              </Button>
            )}
          </div>
        </div>
        {!items.length && (
          <p className="border-t p-5 text-sm text-muted-foreground">
            {fund.obligations.length ? "No matching items." : "No obligations or notes recorded yet."}
          </p>
        )}
        {items.map((item) => (
          <article key={item._id} className="grid gap-3 border-t p-4 text-sm sm:grid-cols-[1fr_auto] sm:p-5">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="break-words font-medium">{item.description}</h3>
                <Badge variant={item.settled ? "secondary" : "outline"}>
                  {item.settled ? "Closed" : item.paid ? "Partly paid" : "Open"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {FUND_KINDS[item.kind]} · {item.person ? people.get(item.person) : "Company"} ·{" "}
                {formatMonth(item.month)}
              </p>
              {item.note && <p className="max-w-xl break-words text-muted-foreground">{item.note}</p>}
              {item.settledMonth && (
                <p className="break-words text-xs text-muted-foreground">
                  Closed {formatMonth(item.settledMonth)} · {item.settlementNote}
                </p>
              )}
              {item.payments.map((id) => {
                const entry = entries.get(id);
                return (
                  entry && (
                    <div key={id} className="flex flex-wrap items-center gap-2">
                      <Link className="text-primary-bright hover:underline" to={`${base}/transactions/${id}`}>
                        {formatWhen(entry)} · {formatAmount(entry.amount, entry.currency)} ·{" "}
                        {entry.description}
                      </Link>
                      {canEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-11 sm:min-h-8"
                          onClick={() => setEdit({ operation: "unlink", item, payment: id })}
                        >
                          Unlink
                        </Button>
                      )}
                    </div>
                  )
                );
              })}
              {item.importSource && <p className="text-xs text-muted-foreground">{item.importSource}</p>}
            </div>
            {item.amount > 0 && (
              <div className="sm:text-right">
                <p className="font-semibold tabular-nums">
                  {formatAmount(
                    item.settled || item.kind === "note" ? item.amount : item.remaining,
                    item.currency,
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {item.kind === "note"
                    ? "Reference amount"
                    : item.settled
                      ? "Original amount"
                      : "Outstanding"}
                </p>
                {item.paid > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Paid {formatAmount(item.paid, item.currency)}
                  </p>
                )}
              </div>
            )}
            {canEdit && (!item.settled || item.settledMonth) && (
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                {!item.settled && item.kind !== "note" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="min-h-11 sm:min-h-8"
                    onClick={() => setEdit({ operation: "link", item })}
                  >
                    Link payment
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="min-h-11 sm:min-h-8"
                  onClick={() => setEdit({ operation: item.settled ? "reopen" : "close", item })}
                >
                  {item.settled ? "Reopen" : item.kind === "note" ? "Close note" : "Close without payment"}
                </Button>
              </div>
            )}
          </article>
        ))}
      </section>
      <Ledger rows={fund.rows} people={people} />
      {canEdit && edit && (
        <FundDialog
          edit={edit}
          entries={entries}
          month={month}
          settings={settings}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

function Ledger({ rows, people }: { rows: FundEntry[]; people: Map<string, string> }) {
  const { base } = useFinance();
  const [limit, setLimit] = useState(25);
  const [period, setPeriod] = useState("");
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const months = [...new Set(rows.flatMap((row) => (row.month ? [row.month] : [])))];
  const filtered = rows.filter(
    (row) =>
      (!period || (row.month ?? "undated") === period) &&
      (!type || row.type === type) &&
      [row.description, people.get(row.person ?? "")]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="rounded-xl border bg-card shadow-surface">
      <div className="space-y-3 p-4 sm:p-5">
        <h2 className="font-semibold">Fund movements</h2>
        <p className="text-sm text-muted-foreground">
          Running balances include all earlier dated entries, even when filtered. Undated entries only count
          in the totals above. Reimbursements reduce cash without reducing the fund again.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr]">
          <Input
            type="search"
            aria-label="Search fund movements"
            placeholder="Search descriptions or people"
            className="col-span-2 sm:col-span-1"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(25);
            }}
          />
          <Select
            aria-label="Movement type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setLimit(25);
            }}
          >
            <option value="">All types</option>
            {ENTRY_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Movement month"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              setLimit(25);
            }}
          >
            <option value="">All months</option>
            {months.map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
            <option value="undated">Undated</option>
          </Select>
        </div>
        <p role="status" className="text-xs text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "movement" : "movements"}
        </p>
      </div>
      <div className="hidden grid-cols-[1fr_10rem_11rem] gap-4 border-t px-5 py-3 text-right text-xs font-medium text-muted-foreground md:grid">
        <span className="text-left">Transaction</span>
        <span>Fund change</span>
        <span>Running balance</span>
      </div>
      {!filtered.length && (
        <p className="border-t p-5 text-sm text-muted-foreground">
          {rows.length ? "No movements match the filters." : "Recorded transactions will appear here."}
        </p>
      )}
      {filtered.slice(0, limit).map((row) => (
        <div
          key={row._id}
          className="grid grid-cols-2 items-start gap-3 border-t p-4 text-sm md:grid-cols-[1fr_10rem_11rem] md:gap-4 md:px-5"
        >
          <div className="col-span-2 min-w-0 md:col-span-1">
            <Link
              className="break-words font-medium text-primary-bright hover:underline"
              to={`${base}/transactions/${row._id}`}
            >
              {row.description}
              <ArrowUpRight aria-hidden className="ml-1 inline size-3.5" />
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatWhen(row)} · {TYPE_LABEL[row.type]}
              {row.person && ` · ${people.get(row.person)}`} · {formatAmount(row.amount, row.currency)}
            </p>
          </div>
          <div className="min-w-0 md:text-right">
            <p className="text-xs text-muted-foreground md:hidden">Fund change</p>
            <MoneyText value={row.change} exact stacked />
          </div>
          <div className="min-w-0 text-right">
            <p className="text-xs text-muted-foreground md:hidden">Running balance</p>
            {row.balance ? (
              <MoneyText value={row.balance} exact stacked />
            ) : (
              <span className="text-xs text-muted-foreground">Month needed</span>
            )}
          </div>
        </div>
      ))}
      {filtered.length > limit && (
        <div className="border-t p-4 text-center">
          <Button variant="outline" onClick={() => setLimit(limit + 25)}>
            Show more
          </Button>
        </div>
      )}
    </section>
  );
}

function FundDialog({
  edit,
  entries,
  month,
  settings,
  onClose,
}: {
  edit: Edit;
  entries: Map<string, FundEntry>;
  month: string;
  settings: FinanceSettings;
  onClose: () => void;
}) {
  const { base } = useFinance();
  const fetcher = useFetcher<typeof action>();
  const [kind, setKind] = useState("contribution");
  const item = edit.operation === "create" ? null : edit.item;
  const title = item?.kind === "note" && edit.operation === "close" ? "Close note" : actions[edit.operation];
  const canSubmit = edit.operation !== "link" || !!item?.candidates.length;
  const saving = fetcher.state !== "idle";
  const field = "grid min-w-0 gap-1.5 text-sm font-medium";
  useEffect(() => {
    if (!saving && fetcher.data?.ok) {
      toast.success("Fund updated");
      onClose();
    }
  }, [saving, fetcher.data, onClose]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <fetcher.Form method="post" className="space-y-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {item?.description ?? "Track an amount due or keep a note alongside the ledger."}
            </DialogDescription>
          </DialogHeader>
          <input type="hidden" name="operation" value={edit.operation} />
          {item ? (
            <>
              <input type="hidden" name="id" value={item._id} />
              <input type="hidden" name="version" value={item.version} />
              {edit.operation === "link" &&
                (item.candidates.length ? (
                  <label className={field}>
                    Existing payment
                    <Select name="payment" required defaultValue="">
                      <option value="">Select a transaction</option>
                      {item.candidates.map((id) => {
                        const entry = entries.get(id);
                        return (
                          entry && (
                            <option key={id} value={id}>
                              {formatWhen(entry)} · {formatAmount(entry.amount, entry.currency)} ·{" "}
                              {entry.description}
                            </option>
                          )
                        );
                      })}
                    </Select>
                    <span className="font-normal text-muted-foreground">
                      Outstanding {formatAmount(item.remaining, item.currency)}. Linking this payment leaves
                      the ledger unchanged.
                    </span>
                  </label>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No matching {item.kind === "advance" ? "reimbursement" : "partner contribution"} found for
                    this person. Record a dated payment in {item.currency} up to{" "}
                    {formatAmount(item.remaining, item.currency)} under{" "}
                    <Link
                      to={`${base}/transactions?person=${item.person}&type=${item.kind === "advance" ? "reimbursement" : "contribution"}`}
                      className="text-primary-bright underline"
                    >
                      Transactions
                    </Link>
                    , then link it here.
                  </p>
                ))}
              {edit.operation === "unlink" && (
                <>
                  <input type="hidden" name="payment" value={edit.payment} />
                  <p className="text-sm text-muted-foreground">
                    This removes the link to {entries.get(edit.payment!)?.description}. The original
                    transaction stays in the ledger.
                  </p>
                </>
              )}
              {edit.operation === "close" && (
                <>
                  <label className={field}>
                    Closing month
                    <Input
                      name="month"
                      required
                      type="month"
                      min={item.month}
                      defaultValue={month < item.month ? item.month : month}
                    />
                  </label>
                  {item.kind !== "note" && (
                    <p className="text-sm text-muted-foreground">
                      Use this for a waiver or correction. If money changed hands, use Link payment instead.
                    </p>
                  )}
                </>
              )}
              {edit.operation !== "link" && (
                <label className={field}>
                  Reason
                  <Textarea
                    name="reason"
                    required
                    maxLength={500}
                    placeholder="Explain the change for Finance history"
                  />
                </label>
              )}
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={field}>
                  Kind
                  <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
                    {Object.entries(FUND_KINDS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                  {kind === "advance" && (
                    <span className="text-xs font-normal text-muted-foreground">
                      First record the company expense in Transactions and select the person who covered it.
                      Link their reimbursement here when paid.
                    </span>
                  )}
                </label>
                <label className={field}>
                  Month
                  <Input type="month" name="month" min="2020-01" required defaultValue={month} />
                </label>
              </div>
              <label className={field}>
                Description
                <Input name="description" required maxLength={200} />
              </label>
              <label className={field}>
                Person
                <Select name="person" required={kind !== "note"} defaultValue="">
                  <option value="">{kind === "note" ? "Company" : "Choose a person"}</option>
                  {settings.people.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                      {!p.active && " (inactive)"}
                    </option>
                  ))}
                </Select>
              </label>
              {kind !== "note" && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <label className={field}>
                    Amount
                    <Input name="amount" type="number" min="0.01" step="0.01" inputMode="decimal" required />
                  </label>
                  <label className={field}>
                    Currency
                    <Select name="currency" defaultValue="BDT">
                      <option>BDT</option>
                      <option>USD</option>
                    </Select>
                  </label>
                  <label className={field}>
                    BDT per USD
                    <Input
                      name="rate"
                      type="number"
                      min="1"
                      max="10000"
                      step="0.0001"
                      inputMode="decimal"
                      required
                      defaultValue={settings.defaultRate ?? ""}
                    />
                  </label>
                </div>
              )}
              <label className={field}>
                Note (optional)
                <Textarea name="note" maxLength={1000} />
              </label>
            </>
          )}
          {fetcher.data && !fetcher.data.ok && (
            <p role="alert" className="text-sm text-danger-ink">
              {fetcher.data.error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              {canSubmit ? "Cancel" : "Back"}
            </Button>
            {canSubmit && (
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : title}
              </Button>
            )}
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}
