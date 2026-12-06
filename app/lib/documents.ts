import type { Contract, ContractStatus, ContractType } from "~/lib/types";
import { DOCUMENT_TYPE_LABEL } from "~/lib/types";

/**
 * One place for how a client document reads on screen, shared by the portal,
 * the admin panel and the public signing page. The three say the same thing
 * in different voices — a client sees "Awaiting your signature" where an
 * admin sees "Sent, awaiting client" — so the wording is split by audience
 * here rather than re-derived (and drifting) in each route.
 */

type BadgeVariant = "default" | "secondary" | "outline" | "destructive";

/** How the client (or a link recipient) sees each status. */
export const CLIENT_STATUS_LABEL: Record<ContractStatus, string> = {
  draft: "Draft",
  sent: "Awaiting your signature",
  client_signed: "Awaiting WebLaud countersignature",
  accepted: "Fully executed",
  declined: "Declined",
  void: "Withdrawn",
};

/** How the agency sees each status. */
export const ADMIN_STATUS_LABEL: Record<ContractStatus, string> = {
  draft: "Draft",
  sent: "Sent — awaiting client",
  client_signed: "Needs your countersignature",
  accepted: "Fully executed",
  declined: "Declined by client",
  void: "Void",
};

export const STATUS_VARIANT: Record<ContractStatus, BadgeVariant> = {
  draft: "secondary",
  sent: "outline",
  client_signed: "outline",
  accepted: "default",
  declined: "destructive",
  void: "destructive",
};

export function documentTypeLabel(type: ContractType | undefined): string {
  return DOCUMENT_TYPE_LABEL[type ?? "contract"] ?? "Document";
}

/**
 * Whether this document is still waiting on the viewer. Expiry is checked
 * too: an expired document is readable but no longer signable, and the
 * backend refuses it either way (ContractService.sign), so the form must not
 * be offered.
 */
export function awaitsClientSignature(
  doc: Pick<Contract, "status" | "isExpired">,
): boolean {
  return doc.status === "sent" && !doc.isExpired;
}

/** Whether the agency still owes this document a countersignature. */
export function awaitsCountersignature(
  doc: Pick<Contract, "status">,
): boolean {
  return doc.status === "client_signed";
}

/** A signed copy only exists once at least the client has signed. */
export function hasSignedCopy(doc: Pick<Contract, "status">): boolean {
  return doc.status === "client_signed" || doc.status === "accepted";
}

/**
 * Sorts the documents a client most needs to act on to the top: anything
 * awaiting their signature first, then everything else newest-first.
 */
export function byAttentionThenRecency(a: Contract, b: Contract): number {
  const weight = (doc: Contract) => (awaitsClientSignature(doc) ? 0 : 1);
  const diff = weight(a) - weight(b);
  if (diff !== 0) return diff;
  return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
}
