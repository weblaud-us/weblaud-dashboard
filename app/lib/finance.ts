/**
 * Finance (/cpadmin/finance and /portal/finance): types, labels, money
 * formatting, form parsing and the history's old/new comparison. Plain
 * functions with no server imports, so both the pages and the tests use them.
 *
 * Backend: backend/src/modules/finance. The totals themselves are worked out
 * there, in finance-report.ts, and never here.
 */

export type FinanceAccess = "none" | "view" | "edit";

export type EntryType = "income" | "contribution" | "expense" | "withdrawal" | "payout" | "reimbursement";

export type Currency = "BDT" | "USD";
export type PersonKind = "partner" | "worker" | "former";

export interface Money {
  bdt: number;
  usd: number;
}

export interface FinancePerson {
  _id: string;
  name: string;
  kind: PersonKind;
  active: boolean;
  note?: string;
}

interface FinanceBy {
  user?: string;
  name: string;
}

export interface FinanceEntry {
  clientSource?: string | null;
  importSource?: string | null;
  payerReviewRequired?: boolean;
  source?: { kind: "payroll"; payment: string; month: string } | null;
  _id: string;
  type: EntryType;
  amount: number;
  currency: Currency;
  rate: number;
  /** 'YYYY-MM', or null for an imported entry nobody has dated yet. */
  month: string | null;
  /** Midnight UTC, or null when only the month is known. */
  date: string | null;
  description: string;
  category: string | null;
  person: { _id: string; name: string } | null;
  note: string;
  version: number;
  value: Money;
  createdBy: FinanceBy;
  updatedBy: FinanceBy;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: FinanceBy | null;
  deleteReason: string | null;
}

export interface Flows {
  operating: Money;
  reimbursements: Money;
  clientIncome: Money;
  contributions: Money;
  revenue: Money;
  expenses: Money;
  net: Money;
  withdrawals: Money;
  payouts: Money;
  takenOut: Money;
}

export interface PersonBalance {
  _id: string;
  name: string;
  kind: PersonKind;
  active: boolean;
  note: string;
  contributed: Money;
  paidForCompany: Money;
  paidBack: Money;
  owed: Money;
  withdrawn: Money;
  paidForWork: Money;
  takenOut: Money;
}

export interface FinanceReport {
  entryCount: number;
  reviewCount: number;
  period: string;
  years: string[];
  undated: number;
  now: Flows & { balance: Money; owed: Money; cash: Money };
  flows: Flows;
  months: Array<{
    month: string | null;
    revenue: Money;
    expenses: Money;
    net: Money;
    takenOut: Money;
  }>;
  categories: Array<{ category: string; total: Money; share: number }>;
  paidByCompany: Money;
  people: PersonBalance[];
}

export interface FinanceSettings {
  defaultRate: number | null;
  categories: string[];
  people: FinancePerson[];
}

export interface EntryList {
  items: FinanceEntry[];
  totals: { in: Money; out: Money };
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export type HistoryAction = "created" | "imported" | "updated" | "deleted" | "restored";
export type HistorySubject = "entry" | "person" | "settings" | "access" | "report" | "obligation";

export interface HistoryRow {
  _id: string;
  at: string;
  actorName: string;
  action: HistoryAction;
  entity: HistorySubject;
  entityId: string;
  label: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason?: string;
}

// ---------------------------------------------------------------- labels

export const ENTRY_TYPES: EntryType[] = [
  "income",
  "contribution",
  "expense",
  "withdrawal",
  "payout",
  "reimbursement",
];

export const TYPE_LABEL: Record<EntryType, string> = {
  income: "Client payment",
  contribution: "Partner contribution",
  expense: "Expense",
  withdrawal: "Profit withdrawal",
  payout: "Payment for work",
  reimbursement: "Paid back",
};

/** One line under the type picker, so nobody has to guess which to use. */
export const TYPE_HINT: Record<EntryType, string> = {
  income: "A client paid the company.",
  contribution: "A partner put their own money into the company.",
  expense: "A company cost, paid by the company or by one of you.",
  withdrawal: "A partner took profit out.",
  payout: "Someone was paid for their work.",
  reimbursement: "The company paid someone back for an expense they covered.",
};

/** What the person field means for each type. Absent: the type has no person. */
export const PERSON_LABEL: Partial<Record<EntryType, string>> = {
  contribution: "Who put it in",
  expense: "Paid by",
  withdrawal: "Who took it",
  payout: "Who was paid",
  reimbursement: "Who was paid back",
};

export const KIND_LABEL: Record<PersonKind, string> = {
  partner: "Partner",
  worker: "Paid for work",
  former: "Former partner",
};

export const ACCESS_LABEL: Record<FinanceAccess, string> = {
  none: "No access",
  view: "Can view",
  edit: "Can edit",
};

export const ACTION_LABEL: Record<HistoryAction, string> = {
  created: "Added",
  imported: "Imported",
  updated: "Changed",
  deleted: "Deleted",
  restored: "Restored",
};

export const SUBJECT_LABEL: Record<HistorySubject, string> = {
  entry: "Entry",
  person: "Person",
  settings: "Settings",
  access: "Access",
  report: "Monthly report",
  obligation: "Fund item",
};

/** Money coming into the company. Everything else goes out. */
export const isMoneyIn = (type: EntryType) => type === "income" || type === "contribution";

// ------------------------------------------------------------ formatting

const bdtFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const bdtExact = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const usdFormat = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "12,345 BDT", or with paisa when `exact`. A minus sign, not a hyphen. */
export function formatBdt(value: number, { exact = false } = {}): string {
  const text = (exact ? bdtExact : bdtFormat).format(Math.abs(value));
  return `${sign(value, exact ? 2 : 0)}${text} BDT`;
}

/** "$100.37" */
export function formatUsd(value: number): string {
  return `${sign(value, 2)}$${usdFormat.format(Math.abs(value))}`;
}

/** An amount in the currency it was entered in. */
export function formatAmount(amount: number, currency: Currency): string {
  return currency === "USD" ? formatUsd(amount) : formatBdt(amount, { exact: true });
}

// Negative only if it still is once rounded for display: no "−0 BDT".
function sign(value: number, digits: number) {
  return Number(value.toFixed(digits)) < 0 ? "−" : "";
}

const monthFormat = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const shortMonthFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-05" → "May 2026". */
export function formatMonth(month: string, { short = false } = {}): string {
  const date = new Date(`${month}-01T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return month;
  return (short ? shortMonthFormat : monthFormat).format(date);
}

/** When an entry happened: the day if known, else the month, else "No date". */
export function formatWhen(entry: Pick<FinanceEntry, "date" | "month">): string {
  if (entry.date) return dayFormat.format(new Date(entry.date));
  if (entry.month) return formatMonth(entry.month);
  return "No date";
}

/** What another currency comes to at `rate` BDT per USD, for the form's preview. */
export function convert(amount: number, currency: Currency, rate: number): Money | null {
  if (!(amount > 0) || !(rate > 0)) return null;
  return currency === "USD"
    ? { usd: amount, bdt: Math.round(amount * rate * 100) / 100 }
    : { bdt: amount, usd: Math.round((amount / rate) * 100) / 100 };
}

// ---------------------------------------------------------------- forms

/** "1,250.50" and "1250.5" are both 1250.5. Anything else is NaN. */
export function readNumber(value: FormDataEntryValue | null): number {
  const text = String(value ?? "").replace(/[,\s]/g, "");
  return text === "" ? NaN : Number(text);
}

export interface EntryBody {
  clientSource?: string;
  confirmPayer?: boolean;
  type: EntryType;
  amount: number;
  currency: Currency;
  rate: number;
  date?: string;
  monthOnly?: boolean;
  description: string;
  category?: string;
  person?: string;
  note: string;
}

/**
 * The entry form as the API wants it. Fields the type has no use for are left
 * out, so a person picked before switching to "Client payment" isn't sent.
 * Returns an error to show instead when the form can't be sent as it is; the
 * API checks everything again.
 */
export function readEntryForm(form: FormData): { body: EntryBody } | { error: string } {
  const type = String(form.get("type") ?? "") as EntryType;
  if (!ENTRY_TYPES.includes(type)) return { error: "Choose what kind of entry this is." };

  const amount = readNumber(form.get("amount"));
  if (!(amount > 0)) return { error: "Enter an amount above 0." };
  const rate = readNumber(form.get("rate"));
  if (!(rate > 0)) return { error: "Enter the exchange rate: how many BDT one USD costs." };

  const currency = form.get("currency") === "USD" ? "USD" : "BDT";
  const monthOnly = form.get("monthOnly") === "on";
  // A month field sends "2026-05"; the API wants a day, and keeps only the month.
  let date = String(form.get(monthOnly ? "month" : "date") ?? "").trim();
  if (monthOnly && /^\d{4}-\d{2}$/.test(date)) date = `${date}-01`;

  const body: EntryBody = {
    type,
    amount: Math.round(amount * 100) / 100,
    currency,
    rate,
    description: String(form.get("description") ?? "").trim(),
    note: String(form.get("note") ?? "").trim(),
  };
  if (type === "income" && form.has("clientSource"))
    body.clientSource = String(form.get("clientSource") ?? "").trim();
  if (form.get("confirmPayer") === "on") body.confirmPayer = true;
  if (date) {
    body.date = date;
    body.monthOnly = monthOnly;
  }
  if (type === "expense") {
    const category = String(form.get("category") ?? "");
    if (category) body.category = category;
  }
  const person = String(form.get("person") ?? "");
  // "company" is the expense picker's "Paid by the company".
  if (PERSON_LABEL[type] && person && person !== "company") body.person = person;
  return { body };
}

/** Validation details the API sends with a 400, as sentences. */
export function validationMessages(details: unknown): string[] {
  if (!Array.isArray(details)) return [];
  return details.flatMap((item) =>
    item && typeof item === "object" && Array.isArray((item as { errors?: unknown }).errors)
      ? ((item as { errors: unknown[] }).errors.filter((e) => typeof e === "string") as string[])
      : [],
  );
}

// ----------------------------------------------------------- list filters

/** The transaction filters the API accepts, in the order the filter bar shows them. */
export const ENTRY_FILTERS = ["q", "type", "category", "person", "period", "show", "from", "to"] as const;

/**
 * The list's query string for the API: only known, non-empty filters, so a
 * blank select doesn't come back as a 400. Page and limit pass through too.
 */
export function entryQuery(params: URLSearchParams, extra: Record<string, string | number> = {}) {
  const query = new URLSearchParams();
  for (const name of ENTRY_FILTERS) {
    const value = params.get(name)?.trim();
    if (value) query.set(name, value);
  }
  for (const [name, value] of Object.entries(extra)) query.set(name, String(value));
  return query.toString();
}

// ----------------------------------------------------------------- history

/** The fields of an entry snapshot, in the order a change is described. */
const FIELD_LABEL: Record<string, string> = {
  clientSource: "Client / source",
  importSource: "Workbook row",
  payerReviewRequired: "Payer needs review",
  extraCategories: "Additional categories",
  publishedAt: "Published",
  settledMonth: "Settled in",
  payments: "Linked payments",
  settlementNote: "Settlement note",
  sequence: "Revision",
  version: "Version",
  type: "Type",
  description: "Description",
  amount: "Amount",
  currency: "Currency",
  rate: "Rate",
  date: "Date",
  month: "Month",
  category: "Category",
  person: "Person",
  note: "Note",
  name: "Name",
  kind: "Kind",
  active: "Active",
  defaultRate: "Exchange rate",
  isPartner: "Partner",
  source: "Recorded by",
  access: "Finance access",
};

export interface FieldChange {
  field: string;
  label: string;
  from: string;
  to: string;
}

function showValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field === "source" && typeof value === "object" && "month" in value)
    return "Payroll · " + String(value.month);
  if (field === "type" && typeof value === "string" && value in TYPE_LABEL) {
    return TYPE_LABEL[value as EntryType];
  }
  if (field === "kind" && typeof value === "string" && value in KIND_LABEL) {
    return KIND_LABEL[value as PersonKind];
  }
  if (field === "access" && typeof value === "string" && value in ACCESS_LABEL) {
    return ACCESS_LABEL[value as FinanceAccess];
  }
  if (field === "month" && typeof value === "string") return formatMonth(value);
  if (field === "date" && typeof value === "string") return dayFormat.format(new Date(value));
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return value.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return String(value);
}

/**
 * What a history row changed, field by field. A row with only `after` (added,
 * imported, restored) or only `before` (deleted) lists the values it had. A
 * month that only changed because the date did is left out.
 */
export function describeChanges(row: Pick<HistoryRow, "before" | "after">): FieldChange[] {
  const { before, after } = row;
  const fields = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].sort(
    (a, b) => order(a) - order(b),
  );
  const changes: FieldChange[] = [];
  for (const field of fields) {
    const from = before?.[field];
    const to = after?.[field];
    if (before && after && JSON.stringify(from) === JSON.stringify(to)) continue;
    if (before && after && field === "month" && after.date && from !== to) {
      const dateMoved = JSON.stringify(before.date) !== JSON.stringify(after.date);
      if (dateMoved) continue;
    }
    changes.push({
      field,
      label: FIELD_LABEL[field] ?? field,
      from: before ? showValue(field, from) : "",
      to: after ? showValue(field, to) : "",
    });
  }
  return changes;
}

function order(field: string) {
  const index = Object.keys(FIELD_LABEL).indexOf(field);
  return index === -1 ? 99 : index;
}

/** The part of a page URL after /finance: which area it lives in. */
export function financeBase(pathname: string): "/cpadmin/finance" | "/portal/finance" {
  return pathname.startsWith("/cpadmin") ? "/cpadmin/finance" : "/portal/finance";
}
