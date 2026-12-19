import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { toast } from "sonner";
import type { Currency, EntryType, FinanceEntry, FinanceSettings } from "~/lib/finance";
import {
  convert,
  ENTRY_TYPES,
  formatBdt,
  formatUsd,
  PERSON_LABEL,
  readNumber,
  TYPE_HINT,
  TYPE_LABEL,
} from "~/lib/finance";
import type { WriteResult } from "~/lib/finance.server";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";

export type EntryFormMode =
  | { kind: "add"; type?: EntryType }
  | { kind: "edit"; entry: FinanceEntry }
  | { kind: "duplicate"; entry: FinanceEntry };

const DESCRIPTION_HINT: Record<EntryType, string> = {
  income: "Client and what for, e.g. Client Payment #7 – Acme website",
  contribution: "e.g. Fund contribution – October",
  expense: "e.g. Hosting renewal",
  withdrawal: "e.g. Profit withdrawal",
  payout: "e.g. Payment for work – landing page",
  reimbursement: "e.g. Paid back for October expenses",
};

/** Today in the browser's own timezone, as a date field wants it. */
const today = () => new Date().toLocaleDateString("en-CA");

/**
 * Add, edit or duplicate an entry. Posts to the page's own action with
 * `intent` create or update; the action answers { ok } or { ok: false, error }.
 */
export function EntryFormDialog({
  mode,
  settings,
  onClose,
  action,
}: {
  mode: EntryFormMode | null;
  settings: FinanceSettings;
  onClose: () => void;
  /** Where to post, when it isn't the current page. */
  action?: string;
}) {
  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        {mode && (
          <EntryForm key={formKey(mode)} mode={mode} settings={settings} onDone={onClose} action={action} />
        )}
      </DialogContent>
    </Dialog>
  );
}

const formKey = (mode: EntryFormMode) => (mode.kind === "add" ? "add" : `${mode.kind}-${mode.entry._id}`);

function EntryForm({
  mode,
  settings,
  onDone,
  action,
}: {
  mode: EntryFormMode;
  settings: FinanceSettings;
  onDone: () => void;
  action?: string;
}) {
  const fetcher = useFetcher<WriteResult<unknown>>();
  const source = mode.kind === "add" ? null : mode.entry;
  const isEdit = mode.kind === "edit";

  const [type, setType] = useState<EntryType>(
    source?.type ?? (mode.kind === "add" ? mode.type : null) ?? "expense",
  );
  const [currency, setCurrency] = useState<Currency>(source?.currency ?? "BDT");
  const [amount, setAmount] = useState(source ? String(source.amount) : "");
  const [rate, setRate] = useState(
    String(isEdit ? source!.rate : (settings.defaultRate ?? source?.rate ?? "")),
  );
  // An edit keeps what is known: a day, only a month, or (from the sheet) nothing.
  const [monthOnly, setMonthOnly] = useState(isEdit ? !!source!.month && !source!.date : false);
  const [date, setDate] = useState(isEdit ? (source!.date?.slice(0, 10) ?? "") : today());
  const [month, setMonth] = useState(isEdit ? (source!.month ?? "") : today().slice(0, 7));
  const wasUndated = isEdit && !source!.month;

  const isSaving = fetcher.state !== "idle";
  const result = fetcher.data;
  useEffect(() => {
    if (fetcher.state === "idle" && result?.ok) {
      toast.success(isEdit ? "Entry saved" : "Entry added");
      onDone();
    }
  }, [fetcher.state, result, isEdit, onDone]);

  const personLabel = PERSON_LABEL[type];
  const people = settings.people.filter(
    (p) => p.active || p._id === source?.person?._id || type === "contribution" || type === "reimbursement",
  );
  const preview = convert(readNumber(amount), currency, readNumber(rate));
  const title = { add: "Add entry", edit: "Edit entry", duplicate: "Duplicate entry" }[mode.kind];

  return (
    <fetcher.Form method="post" action={action} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {mode.kind === "duplicate"
            ? "A new entry with the same details. Check the date and amount before you save."
            : "Every change is kept in the history, with your name."}
        </DialogDescription>
      </DialogHeader>

      <input type="hidden" name="intent" value={isEdit ? "update" : "create"} />
      {isEdit && <input type="hidden" name="version" value={source!.version} />}

      <div className="space-y-2">
        <Label htmlFor="entry-type">Type</Label>
        <Select
          id="entry-type"
          name="type"
          value={type}
          onChange={(e) => setType(e.target.value as EntryType)}
        >
          {ENTRY_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </Select>
        <p className="text-xs text-muted-foreground">{TYPE_HINT[type]}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="entry-description">Description</Label>
        <Input
          id="entry-description"
          name="description"
          required
          maxLength={200}
          defaultValue={source?.description ?? ""}
          placeholder={DESCRIPTION_HINT[type]}
        />
      </div>

      {type === "income" && (
        <div className="space-y-2">
          <Label htmlFor="client-source">Client or income source</Label>
          <Input
            id="client-source"
            name="clientSource"
            maxLength={120}
            defaultValue={source?.clientSource ?? ""}
            placeholder="Client, platform or project"
          />
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto] gap-3 sm:grid-cols-[1fr_auto_8rem]">
        <div className="space-y-2">
          <Label htmlFor="entry-amount">Amount</Label>
          <Input
            id="entry-amount"
            name="amount"
            inputMode="decimal"
            required
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="entry-currency">Currency</Label>
          <Select
            id="entry-currency"
            name="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
          >
            <option value="BDT">BDT</option>
            <option value="USD">USD</option>
          </Select>
        </div>
        <div className="col-span-2 space-y-2 sm:col-span-1">
          <Label htmlFor="entry-rate">BDT per USD</Label>
          <Input
            id="entry-rate"
            name="rate"
            inputMode="decimal"
            required
            autoComplete="off"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        </div>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground tabular-nums" aria-live="polite">
        {preview
          ? currency === "USD"
            ? `Comes to ${formatBdt(preview.bdt, { exact: true })}.`
            : `Comes to ${formatUsd(preview.usd)}.`
          : "This entry keeps its own rate, so a later change to the rate doesn't move it."}
      </p>

      <div className="space-y-2">
        <Label htmlFor={monthOnly ? "entry-month" : "entry-date"}>{monthOnly ? "Month" : "Date"}</Label>
        {monthOnly ? (
          <Input
            id="entry-month"
            name="month"
            type="month"
            required={!wasUndated}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        ) : (
          <Input
            id="entry-date"
            name="date"
            type="date"
            required={!wasUndated}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        )}
        <label className="flex items-center gap-2 text-sm text-ink-secondary">
          <input
            type="checkbox"
            name="monthOnly"
            checked={monthOnly}
            onChange={(e) => setMonthOnly(e.target.checked)}
            className="size-4 accent-[#0a84ff]"
          />
          Only the month is known
        </label>
        {wasUndated && (
          <p className="text-xs text-warning-ink">
            This entry came from the spreadsheet without a date. Add one when you know it.
          </p>
        )}
      </div>

      {isEdit && source?.payerReviewRequired && (
        <label className="flex gap-3 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-warning-ink">
          <input type="checkbox" name="confirmPayer" required className="mt-0.5 size-4 shrink-0" />I checked
          the payer. The spreadsheet assigned this expense automatically.
        </label>
      )}
      {type === "expense" && (
        <div className="space-y-2">
          <Label htmlFor="entry-category">Category</Label>
          <Select id="entry-category" name="category" required defaultValue={source?.category ?? ""}>
            <option value="" disabled>
              Choose a category…
            </option>
            {settings.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      )}

      {personLabel && (
        <div className="space-y-2">
          <Label htmlFor="entry-person">{personLabel}</Label>
          <Select
            id="entry-person"
            name="person"
            required
            defaultValue={source?.person?._id ?? (type === "expense" ? "company" : "")}
          >
            {type === "expense" ? (
              <option value="company">The company</option>
            ) : (
              <option value="" disabled>
                Choose someone…
              </option>
            )}
            {people.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
                {!p.active && " (inactive)"}
              </option>
            ))}
          </Select>
          {type === "expense" && (
            <p className="text-xs text-muted-foreground">
              Choose the person if they paid from their own pocket: the company then owes it back.
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="entry-note">Note</Label>
        <Textarea
          id="entry-note"
          name="note"
          maxLength={1000}
          className="h-20"
          defaultValue={source?.note ?? ""}
        />
      </div>

      {result && !result.ok && (
        <p role="alert" className="text-sm text-danger-ink">
          {result.error}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving…" : isEdit ? "Save changes" : "Add entry"}
        </Button>
      </DialogFooter>
    </fetcher.Form>
  );
}
