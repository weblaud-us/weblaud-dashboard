import { useEffect, useState } from "react";
import { redirect, useFetcher } from "react-router";
import { Copy, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { Route } from "./+types/transactions.$id";
import { answer, createEntry, readFinance, refused, writeFinance } from "~/lib/finance.server";
import type { FinanceEntry, FinanceSettings, HistoryRow } from "~/lib/finance";
import {
  formatAmount,
  formatBdt,
  formatUsd,
  formatWhen,
  PERSON_LABEL,
  readEntryForm,
  TYPE_LABEL,
} from "~/lib/finance";
import { financeBase } from "~/lib/finance";
import { requestPageUrl } from "~/lib/request-url";
import { useFinance } from "~/components/finance/shared";
import { EntryFormDialog, type EntryFormMode } from "~/components/finance/entry-form";
import { HistoryList } from "~/components/finance/history";
import { AdminPageHeader } from "~/components/admin/page-header";
import { Button } from "~/components/ui/button";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { LocalTime } from "~/components/ui/local-time";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";

export async function loader({ request, params }: Route.LoaderArgs) {
  const [{ entry, history }, settings] = await Promise.all([
    readFinance<{ entry: FinanceEntry; history: HistoryRow[] }>(request, `/entries/${params.id}`),
    readFinance<FinanceSettings>(request, "/settings"),
  ]);
  return { entry, history, settings };
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = form.get("intent");
  const version = Number(form.get("version"));
  const path = `/entries/${params.id}`;

  if (intent === "create") {
    // Duplicate: open the copy once it is saved.
    const { result, headers } = await createEntry(request, form);
    if (result.ok) {
      const base = financeBase(requestPageUrl(request).pathname);
      throw redirect(`${base}/transactions/${result.saved._id}`, { headers });
    }
    return answer(Promise.resolve({ result, headers }));
  }
  if (intent === "update") {
    const parsed = readEntryForm(form);
    if ("error" in parsed) return answer(refused(parsed.error));
    return answer(writeFinance(request, "PATCH", path, { ...parsed.body, version }));
  }
  if (intent === "delete") {
    const reason = String(form.get("reason") ?? "").trim();
    if (!reason) return answer(refused("Say why you are deleting this entry."));
    return answer(writeFinance(request, "POST", `${path}/delete`, { version, reason }));
  }
  if (intent === "restore") {
    return answer(writeFinance(request, "POST", `${path}/restore`, { version }));
  }
  return answer(refused("Unknown action."));
}

export default function FinanceEntryPage({ loaderData }: Route.ComponentProps) {
  const { entry, history, settings } = loaderData;
  const { base, canEdit: allowed } = useFinance();
  const [form, setForm] = useState<EntryFormMode | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const restore = useFetcher<typeof action>();
  const canEdit = allowed && !entry.source;
  const isDeleted = !!entry.deletedAt;

  // A duplicate opens its own page: close whatever was open here.
  useEffect(() => {
    setForm(null);
    setIsDeleting(false);
  }, [entry._id]);

  useEffect(() => {
    if (restore.state !== "idle" || !restore.data) return;
    if (restore.data.ok) toast.success("Entry restored");
    else toast.error(restore.data.error);
  }, [restore.state, restore.data]);

  const personLabel = PERSON_LABEL[entry.type];
  const rows: Array<[string, React.ReactNode]> = [
    ["Type", TYPE_LABEL[entry.type]],
    ["When", formatWhen(entry) + (entry.month && !entry.date ? " (day not known)" : "")],
    ["Amount", <span className="tabular-nums">{formatAmount(entry.amount, entry.currency)}</span>],
    ["Rate", <span className="tabular-nums">{entry.rate} BDT per USD</span>],
    [
      "Worth",
      <span className="tabular-nums">
        {formatBdt(entry.value.bdt, { exact: true })}{" "}
        <span className="text-muted-foreground">{formatUsd(entry.value.usd)}</span>
      </span>,
    ],
  ];
  if (entry.importSource) rows.push(["Workbook row", entry.importSource]);
  if (entry.clientSource) rows.push(["Client / source", entry.clientSource]);
  if (entry.category) rows.push(["Category", entry.category]);
  if (personLabel)
    rows.push([personLabel, entry.person?.name ?? (entry.type === "expense" ? "The company" : "—")]);
  if (entry.note) rows.push(["Note", <span className="whitespace-pre-wrap">{entry.note}</span>]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={entry.description}
        backTo={`${base}/transactions`}
        actions={
          canEdit && (
            <div className="flex flex-wrap justify-end gap-2">
              {isDeleted ? (
                <restore.Form method="post">
                  <input type="hidden" name="intent" value="restore" />
                  <input type="hidden" name="version" value={entry.version} />
                  <Button size="sm" type="submit" disabled={restore.state !== "idle"}>
                    <RotateCcw className="size-3.5" />
                    {restore.state !== "idle" ? "Restoring…" : "Restore"}
                  </Button>
                </restore.Form>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={() => setForm({ kind: "edit", entry })}>
                    <Pencil className="size-3.5" />
                    Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setForm({ kind: "duplicate", entry })}>
                    <Copy className="size-3.5" />
                    Duplicate
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setIsDeleting(true)}>
                    <Trash2 className="size-3.5 text-danger-ink" />
                    Delete
                  </Button>
                </>
              )}
            </div>
          )
        }
      />

      {!isDeleted && (!entry.month || entry.payerReviewRequired) && (
        <div className="rounded-lg border border-amber-400/30 p-4 text-sm text-warning-ink">
          {entry.month ? "The spreadsheet inferred the payer." : "This entry has no reporting month."}{" "}
          {canEdit && (
            <button
              type="button"
              className="font-medium underline"
              onClick={() => setForm({ kind: "edit", entry })}
            >
              {entry.month ? "Check and confirm payer" : "Assign month"}
            </button>
          )}
        </div>
      )}
      {entry.source && (
        <a
          className="text-primary"
          href={base.replace(/\/finance$/, "") + "/payroll?month=" + entry.source.month}
        >
          Recorded by Payroll · {entry.source.month} →
        </a>
      )}
      {isDeleted && (
        <div
          role="status"
          className="rounded-lg border border-red-400/25 bg-red-400/[0.06] p-3 text-sm text-ink-secondary"
        >
          Deleted by {entry.deletedBy?.name ?? "someone"} on <LocalTime value={entry.deletedAt!} withTime />.
          It counts in no total.
          {entry.deleteReason && (
            <>
              {" "}
              <span className="text-muted-foreground">Reason:</span> {entry.deleteReason}
            </>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr] items-start">
        <section className="rounded-xl border border-border bg-card shadow-surface p-5">
          <dl className="space-y-3 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[7.5rem_1fr] gap-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 border-t border-border pt-3 text-xs text-muted-foreground">
            Added by {entry.createdBy.name} on <LocalTime value={entry.createdAt} withTime />
            {entry.updatedAt !== entry.createdAt && (
              <>
                {" "}
                · last changed by {entry.updatedBy.name} on <LocalTime value={entry.updatedAt} withTime />
              </>
            )}
          </p>
        </section>

        <section className="rounded-xl border border-border bg-card shadow-surface">
          <h2 className="border-b border-border px-4 py-3 text-sm font-medium text-foreground">History</h2>
          {history.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted-foreground">Nothing recorded.</p>
          ) : (
            <HistoryList rows={history} />
          )}
        </section>
      </div>

      {canEdit && <EntryFormDialog mode={form} settings={settings} onClose={() => setForm(null)} />}
      {canEdit && <DeleteDialog open={isDeleting} entry={entry} onClose={() => setIsDeleting(false)} />}
    </div>
  );
}

function DeleteDialog({ open, entry, onClose }: { open: boolean; entry: FinanceEntry; onClose: () => void }) {
  const fetcher = useFetcher<typeof action>();
  const isSaving = fetcher.state !== "idle";
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      toast.success("Entry deleted. It can be restored from this page.");
      onClose();
    }
  }, [fetcher.state, fetcher.data, onClose]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <fetcher.Form method="post" className="space-y-4">
          <DialogHeader>
            <DialogTitle>Delete this entry?</DialogTitle>
            <DialogDescription>
              It leaves every total, but nothing is erased: it stays in the history and anyone who can edit
              can restore it.
            </DialogDescription>
          </DialogHeader>
          <input type="hidden" name="intent" value="delete" />
          <input type="hidden" name="version" value={entry.version} />
          <div className="space-y-2">
            <Label htmlFor="delete-reason">Why?</Label>
            <Textarea
              id="delete-reason"
              name="reason"
              required
              maxLength={300}
              className="h-20"
              placeholder="e.g. Entered twice"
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
            <Button type="submit" variant="destructive" disabled={isSaving}>
              {isSaving ? "Deleting…" : "Delete entry"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}
