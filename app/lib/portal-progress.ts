import type { Invoice, ProjectMilestone } from "~/lib/types";

/** Start of the UTC calendar day — milestone due dates are stored as UTC midnights (see lib/dates.ts). */
function utcDay(value: string | Date): number {
  const d = new Date(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Due before today (UTC) and not done. A milestone due today isn't late yet. */
export function isMilestoneLate(milestone: Pick<ProjectMilestone, "dueDate" | "status">, now: Date = new Date()) {
  if (!milestone.dueDate || milestone.status === "done") return false;
  return utcDay(milestone.dueDate) < utcDay(now);
}

/**
 * The milestone to show as "next": the first not-done one in due-date order
 * (undated ones last, keeping the PM's order among equals). Null when
 * everything is done or there are none.
 */
export function nextMilestone<T extends Pick<ProjectMilestone, "dueDate" | "status">>(milestones: T[]): T | null {
  const open = milestones
    .map((m, index) => ({ m, index }))
    .filter(({ m }) => m.status !== "done");
  open.sort((a, b) => {
    const da = a.m.dueDate ? utcDay(a.m.dueDate) : Infinity;
    const db = b.m.dueDate ? utcDay(b.m.dueDate) : Infinity;
    return da === db ? a.index - b.index : da - db;
  });
  return open[0]?.m ?? null;
}

/** What has actually been billed: every invoice except drafts and voided ones. */
export function invoicedTotal(invoices: Pick<Invoice, "status" | "total">[]): number {
  return invoices
    .filter((i) => i.status !== "draft" && i.status !== "void")
    .reduce((sum, i) => sum + i.total, 0);
}

/**
 * Σ per currency across everything still owed — sent/overdue invoices count
 * their full total (they have zero payments by construction: any payment
 * flips them to paid/partially_paid — see InvoiceService.settleFromLedger),
 * partially_paid counts only the remaining balance. Grouped by currency,
 * never summed across currencies — no FX conversion anywhere in this system.
 */
export function outstandingByCurrency(invoices: Invoice[]): [string, number][] {
  const totals = new Map<string, number>();
  for (const inv of invoices) {
    let owed = 0;
    if (inv.status === "sent" || inv.status === "overdue") owed = inv.total;
    else if (inv.status === "partially_paid") owed = inv.total - (inv.amountPaid ?? 0);
    else continue;
    totals.set(inv.currency, (totals.get(inv.currency) ?? 0) + owed);
  }
  return [...totals.entries()];
}
