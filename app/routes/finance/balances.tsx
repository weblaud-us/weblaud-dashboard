import { useEffect, useState } from "react";
import { Link, useFetcher } from "react-router";
import { Pencil, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { Route } from "./+types/balances";
import { answer, readFinance, refused, writeFinance } from "~/lib/finance.server";
import type { FinancePerson, FinanceReport, FinanceSettings, Money, PersonKind, PersonBalance } from "~/lib/finance";
import { KIND_LABEL } from "~/lib/finance";
import { MoneyText, useFinance } from "~/components/finance/shared";
import { Badge } from "~/components/ui/badge";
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

export async function loader({ request }: Route.LoaderArgs) {
  const [report, settings] = await Promise.all([
    readFinance<FinanceReport>(request, "/report"),
    readFinance<FinanceSettings>(request, "/settings"),
  ]);
  return { report, people: settings.people };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const name = String(form.get("name") ?? "").trim();
  if (!name) return answer(refused("Enter a name."));
  const body = {
    name,
    kind: String(form.get("kind")) as PersonKind,
    active: form.get("active") === "on",
    note: String(form.get("note") ?? "").trim(),
  };
  const id = String(form.get("id") ?? "");
  return answer(
    id ? writeFinance(request, "PATCH", `/people/${id}`, body) : writeFinance(request, "POST", "/people", body),
  );
}

const COLUMNS: Array<{ key: keyof PersonBalance; label: string; hint: string }> = [
  { key: "contributed", label: "Put in", hint: "Partner contributions" },
  { key: "paidForCompany", label: "Paid for the company", hint: "Expenses paid from their own pocket" },
  { key: "paidBack", label: "Paid back", hint: "What the company has returned" },
  { key: "owed", label: "Still owed", hint: "Paid for the company, less paid back" },
  { key: "takenOut", label: "Taken out", hint: "Profit withdrawals and payments for work" },
];

const isZero = (m: Money) => Math.abs(m.bdt) < 0.5 && Math.abs(m.usd) < 0.005;

export default function FinanceBalances({ loaderData }: Route.ComponentProps) {
  const { report, people } = loaderData;
  const { base, canEdit } = useFinance();
  const [editing, setEditing] = useState<FinancePerson | "new" | null>(null);

  // Partners first, then everyone else; active before inactive.
  const order: PersonKind[] = ["partner", "former", "worker"];
  const rows = [...report.people].sort(
    (a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || Number(b.active) - Number(a.active),
  );
  // The report's own totals where it has them: adding up figures already
  // rounded per person can be a cent out ($1,056.90 for $1,056.91).
  const reported: Partial<Record<keyof PersonBalance, Money>> = {
    contributed: report.now.contributions,
    owed: report.now.owed,
    takenOut: report.now.takenOut,
  };
  const total = (key: keyof PersonBalance) =>
    reported[key] ??
    rows.reduce(
      (sum, p) => {
        const value = p[key] as Money;
        return { bdt: sum.bdt + value.bdt, usd: sum.usd + value.usd };
      },
      { bdt: 0, usd: 0 },
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-white/55 max-w-2xl">
          Everyone's figures since the start. Click a name to see their entries.
        </p>
        {canEdit && (
          <Button size="sm" onClick={() => setEditing("new")}>
            <UserPlus className="size-4" />
            Add person
          </Button>
        )}
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-x-auto">
        <table className="w-full min-w-[52rem] text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs text-white/50">
              <th className="px-4 py-2.5 font-medium">Person</th>
              {COLUMNS.map((c) => (
                <th key={c.key} className="px-3 py-2.5 font-medium text-right" title={c.hint}>
                  {c.label}
                </th>
              ))}
              {canEdit && <th className="w-12 px-2" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((person) => (
              <tr key={person._id} className="border-b border-white/5 align-top hover:bg-white/[0.02]">
                <td className="px-4 py-3 min-w-[11rem]">
                  <Link
                    to={`${base}/transactions?person=${person._id}`}
                    className="font-medium text-white hover:text-primary-bright"
                  >
                    {person.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <Badge variant="secondary">{KIND_LABEL[person.kind]}</Badge>
                    {!person.active && <Badge variant="outline">Inactive</Badge>}
                  </div>
                  {person.note && <p className="mt-1.5 max-w-xs text-xs text-white/45">{person.note}</p>}
                </td>
                {COLUMNS.map((c) => {
                  const value = person[c.key] as Money;
                  return (
                    <td key={c.key} className="px-3 py-3 text-right">
                      {isZero(value) ? (
                        <span className="text-white/25">—</span>
                      ) : (
                        <MoneyText value={value} stacked className={c.key === "owed" ? "font-medium" : undefined} />
                      )}
                    </td>
                  );
                })}
                {canEdit && (
                  <td className="px-2 py-2 text-right">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${person.name}`}
                      onClick={() => setEditing(people.find((p) => p._id === person._id) ?? null)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
            <tr className="border-b border-white/5 align-top">
              <td className="px-4 py-3">
                <Link to={`${base}/transactions?person=company`} className="text-white/80 hover:text-primary-bright">
                  The company itself
                </Link>
              </td>
              <td className="px-3 py-3 text-right text-white/25">—</td>
              <td className="px-3 py-3 text-right">
                <MoneyText value={report.paidByCompany} stacked />
              </td>
              <td className="px-3 py-3 text-right text-white/25" colSpan={3}>
                —
              </td>
              {canEdit && <td />}
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t border-white/15 align-top text-white">
              <td className="px-4 py-3 text-xs font-medium text-white/60">Everyone</td>
              {COLUMNS.map((c) => (
                <td key={c.key} className="px-3 py-3 text-right">
                  <MoneyText value={total(c.key)} stacked />
                </td>
              ))}
              {canEdit && <td />}
            </tr>
          </tfoot>
        </table>
      </div>

      {canEdit && (
        <PersonDialog person={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function PersonDialog({ person, onClose }: { person: FinancePerson | "new" | null; onClose: () => void }) {
  const fetcher = useFetcher<typeof action>();
  const isSaving = fetcher.state !== "idle";
  const existing = person && person !== "new" ? person : null;

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      toast.success("Saved");
      onClose();
    }
  }, [fetcher.state, fetcher.data, onClose]);

  return (
    <Dialog open={person !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {person !== null && (
          <fetcher.Form method="post" className="space-y-4" key={existing?._id ?? "new"}>
            <DialogHeader>
              <DialogTitle>{existing ? `Edit ${existing.name}` : "Add person"}</DialogTitle>
              <DialogDescription>
                Someone money moves to or from. They don't need a login; this is not an account.
              </DialogDescription>
            </DialogHeader>
            {existing && <input type="hidden" name="id" value={existing._id} />}
            <div className="space-y-2">
              <Label htmlFor="person-name">Name</Label>
              <Input id="person-name" name="name" required maxLength={80} defaultValue={existing?.name ?? ""} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="person-kind">Kind</Label>
              <Select id="person-kind" name="kind" defaultValue={existing?.kind ?? "partner"}>
                {(Object.keys(KIND_LABEL) as PersonKind[]).map((kind) => (
                  <option key={kind} value={kind}>
                    {KIND_LABEL[kind]}
                  </option>
                ))}
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm text-white/75">
              <input
                type="checkbox"
                name="active"
                defaultChecked={existing?.active ?? true}
                className="size-4 accent-[#0a84ff]"
              />
              Active: offered when adding entries
            </label>
            <div className="space-y-2">
              <Label htmlFor="person-note">Note</Label>
              <Textarea id="person-note" name="note" maxLength={500} className="h-20" defaultValue={existing?.note ?? ""} />
            </div>
            {fetcher.data && !fetcher.data.ok && (
              <p role="alert" className="text-sm text-red-400">
                {fetcher.data.error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </fetcher.Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
