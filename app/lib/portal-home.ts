import type { ClientProject, Contract, Invoice, PortalUser } from "./types";
import { outstandingByCurrency } from "./portal-progress";

type Identity = Pick<PortalUser, "_id" | "role" | "organization">;

export function homeEnabled(
  user: Identity,
  switches: { client?: string; employee?: string },
  production: boolean,
) {
  if (user.role !== "user" && user.role !== "employee") return false;
  const setting = (user.role === "employee" ? switches.employee : switches.client)?.trim();
  if (!setting) return !production;
  if (setting === "on" || setting === "off") return setting === "on";
  const ids = setting.split(",").map((value) => value.trim());
  const org = typeof user.organization === "string" ? user.organization : user.organization?._id;
  return ids.includes(user._id) || (user.role === "user" && !!org && ids.includes("org:" + org));
}

export function projectFocus(projects: ClientProject[], selected: string) {
  if (selected) return projects.find((project) => project._id === selected);
  return (
    projects.find((project) => project.status === "active") ??
    projects.find((project) => project.status === "planning") ??
    projects[0]
  );
}

export function homeBilling(
  invoices: Invoice[] | null,
  contracts: Contract[] | null,
  selected: string,
) {
  const inScope = (row: { project?: Contract["project"] }) =>
    !selected || (typeof row.project === "object" ? row.project?._id : row.project) === selected;
  const due = invoices
    ?.filter((row) => inScope(row) && ["sent", "overdue", "partially_paid"].includes(row.status))
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
  const balances = due
    ? outstandingByCurrency(due).map(([currency, amount]) => {
        const first = due.find((row) => row.currency === currency)!;
        return {
          currency,
          amount,
          number: first.number,
          due: first.dueDate,
          onReceipt: first.dueOnReceipt,
          id: first._id,
        };
      })
    : null;
  const docs = contracts?.filter(inScope).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const agreement = docs?.find((d) => d.type === "contract" || d.type === "sow") ?? docs?.[0];
  return {
    balances,
    document: agreement
      ? {
          id: agreement._id,
          title: agreement.title,
          status: agreement.status,
          expired: agreement.isExpired,
        }
      : null,
  };
}

export interface EmployeeSummary {
  hours?: {
    next: {
      date: string;
      kind: "today" | "missing" | "draft" | "returned";
      reason?: string;
    } | null;
    remaining: number;
    current: {
      workingToday: boolean;
      status: "open" | "approved" | "paid";
      todayStatus: "draft" | "submitted" | "returned" | null;
      receipt: { date: string; submittedAt: string | null } | null;
      submittedMinutes: number;
      submittedDays: number;
      workingDays: number;
    } | null;
    previous: { month: string; status: "open" | "approved" | "paid" } | null;
  };
  pay?: { month: string; paidOn: string } | null;
  company?: { team: number; payroll: number; finance: number };
}
