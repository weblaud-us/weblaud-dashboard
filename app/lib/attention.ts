import { ADMIN_STATUS_LABEL, CLIENT_STATUS_LABEL } from "./documents";
import type {
  ApprovalStatus,
  ChangeRequestStatus,
  ClientProjectStatus,
  InvoiceStatus,
} from "./types";

export const projectStatuses: Record<ClientProjectStatus, string> = {
  planning: "Planning",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const invoiceStatuses: Record<InvoiceStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  partially_paid: "Partially paid",
  overdue: "Overdue",
  paid: "Paid",
  void: "Void",
};

export const attentionFilters = {
  projects: projectStatuses,
  contracts: {
    ...ADMIN_STATUS_LABEL,
    sent: "Awaiting client",
    client_signed: "To countersign",
  },
  documents: {
    ...CLIENT_STATUS_LABEL,
    sent: "To sign",
    client_signed: "With WebLaud",
  },
  invoices: invoiceStatuses,
  approvals: {
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
  } satisfies Record<ApprovalStatus, string>,
  "change-requests": {
    requested: "Needs pricing",
    quoted: "Awaiting client",
    client_approved: "Approved",
    rejected: "Rejected",
    invoiced: "Invoiced",
  } satisfies Record<ChangeRequestStatus, string>,
};

export type AttentionList = keyof typeof attentionFilters;

export function attentionStatus(list: AttentionList, value: string | null) {
  return value && Object.hasOwn(attentionFilters[list], value) ? value : "";
}

export function matchesSearch(query: string, ...fields: (string | undefined | null)[]) {
  const q = query.trim().toLowerCase();
  return !q || fields.some((field) => field?.toLowerCase().includes(q));
}
