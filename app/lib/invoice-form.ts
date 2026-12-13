import { parsePaymentMethods } from "./payment-methods";

/** One entry per non-empty line — how terms are typed in a textarea. */
export function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * The fields InvoiceFields renders, as the body POST /invoices and
 * PATCH /invoices/:id share. What only a new invoice has (organization,
 * project, number, recurrence) is added by that route.
 */
export function parseInvoiceForm(formData: FormData) {
  const text = (name: string, fallback = "") => String(formData.get(name) ?? fallback).trim();
  const all = (name: string) => formData.getAll(name).map(String);

  const details = all("lineItemDetail");
  const qtys = all("lineItemQty").map(Number);
  const unitPrices = all("lineItemUnitPrice").map(Number);
  const lineItems = all("lineItemDescription")
    .map((description, i) => ({
      description: description.trim(),
      detail: (details[i] ?? "").trim(),
      qty: qtys[i],
      unitPrice: unitPrices[i],
    }))
    .filter((item) => item.description.length > 0);

  return {
    type: text("type", "one_off"),
    currency: text("currency", "USD").toUpperCase(),
    subject: text("subject"),
    reference: text("reference"),
    billToName: text("billToName"),
    unit: text("unit", "hours"),
    lineItems,
    discountPercent: Number(formData.get("discountPercent") ?? 0),
    tax: Number(formData.get("tax") ?? 0),
    issueDate: text("issueDate"),
    dueDate: text("dueDate"),
    dueOnReceipt: formData.get("dueOnReceipt") === "on",
    terms: splitLines(String(formData.get("terms") ?? "")),
    paymentMethods: parsePaymentMethods(formData),
    notes: text("notes"),
  };
}
