import { describe, expect, it } from "vitest";
import { parseInvoiceForm } from "./invoice-form";

function form(entries: [string, string][]) {
  const data = new FormData();
  for (const [name, value] of entries) data.append(name, value);
  return data;
}

describe("parseInvoiceForm", () => {
  it("keeps each line's detail, hours and rate together when a blank line is dropped", () => {
    const { lineItems } = parseInvoiceForm(
      form([
        ["lineItemDescription", "Phase 1"],
        ["lineItemDetail", "Remaining balance"],
        ["lineItemQty", "7.5"],
        ["lineItemUnitPrice", "20"],
        ["lineItemDescription", "  "],
        ["lineItemDetail", ""],
        ["lineItemQty", "1"],
        ["lineItemUnitPrice", "0"],
        ["lineItemDescription", "Phase 2"],
        ["lineItemDetail", ""],
        ["lineItemQty", "72"],
        ["lineItemUnitPrice", "20"],
      ]),
    );

    expect(lineItems).toEqual([
      { description: "Phase 1", detail: "Remaining balance", qty: 7.5, unitPrice: 20 },
      { description: "Phase 2", detail: "", qty: 72, unitPrice: 20 },
    ]);
  });

  it("reads terms one per line and sends an empty list when they were cleared", () => {
    expect(parseInvoiceForm(form([["terms", "First.\r\n\r\n  Second. "]])).terms).toEqual(["First.", "Second."]);
    expect(parseInvoiceForm(form([["terms", ""]])).terms).toEqual([]);
  });

  it("sends the ticked payment methods, and an empty list when none are", () => {
    const methods = parseInvoiceForm(
      form([
        ["paymentMethods", "paypal"],
        ["paymentMethods", "bank"],
        ["paymentMethods", "made-up"],
      ]),
    ).paymentMethods;
    expect(methods).toEqual(["bank", "paypal"]);
    expect(parseInvoiceForm(form([])).paymentMethods).toEqual([]);
  });

  it("treats an unticked checkbox as a fixed due date", () => {
    expect(parseInvoiceForm(form([["dueOnReceipt", "on"]])).dueOnReceipt).toBe(true);
    expect(parseInvoiceForm(form([])).dueOnReceipt).toBe(false);
  });

  it("sends the currency in capitals, the way the bank account's is stored", () => {
    expect(parseInvoiceForm(form([["currency", " usd "]])).currency).toBe("USD");
  });
});
