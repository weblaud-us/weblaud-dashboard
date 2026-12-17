import { useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";
import { PaymentMethodFields } from "~/components/admin/payment-method-fields";
import type { PaymentSetup } from "~/lib/payment-methods";
import type { Invoice, InvoiceLineItem, InvoiceType, InvoiceUnit } from "~/lib/types";

const TYPE_OPTIONS: { value: InvoiceType; label: string }[] = [
  { value: "one_off", label: "One-off" },
  { value: "deposit", label: "Deposit" },
  { value: "milestone", label: "Milestone" },
  { value: "retainer", label: "Retainer" },
];

type LineItemRow = Partial<InvoiceLineItem> & { key: number };

/**
 * The invoice form shared by "New Invoice" and a draft's detail page. Read
 * back with parseInvoiceForm.
 */
export function InvoiceFields({
  invoice,
  initialType,
  defaults,
  paymentSetup,
  detailsLead,
  children,
}: {
  /** The draft being edited; leave out for a new invoice. */
  invoice?: Invoice;
  initialType?:InvoiceType;
  defaults: { issueDate: string; dueDate: string; terms: string[] };
  paymentSetup: PaymentSetup;
  /** Extra fields at the top of the Details card. */
  detailsLead?: ReactNode;
  /** Extra fields at the bottom of the Dates card. */
  children?: ReactNode;
}) {
  const [rows, setRows] = useState<LineItemRow[]>(() =>
    invoice?.lineItems.length ? invoice.lineItems.map((item, key) => ({ ...item, key })) : [{ key: 0 }],
  );
  const [nextKey, setNextKey] = useState(rows.length);
  // New invoices start the way Weblaud bills: by the hour, due upon receipt.
  const [unit, setUnit] = useState<InvoiceUnit>(invoice ? (invoice.unit ?? "qty") : "hours");
  const [dueOnReceipt, setDueOnReceipt] = useState(invoice ? Boolean(invoice.dueOnReceipt) : true);
  const [currency, setCurrency] = useState(invoice?.currency ?? "USD");
  const currencyCode = /^[a-z]{3}$/i.test(currency) ? currency.toUpperCase() : "USD";
  const currencyDigits = new Intl.NumberFormat("en", { style: "currency", currency: currencyCode })
    .resolvedOptions().maximumFractionDigits ?? 2;
  const currencyStep = 10 ** -currencyDigits;
  const isHours = unit === "hours";

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {detailsLead}
          <div className="space-y-2">
            <Label htmlFor="subject">Subject</Label>
            <Input
              id="subject"
              name="subject"
              placeholder="Phase 1 Acceptance & Phase 2 Start (50%)"
              defaultValue={invoice?.subject}
            />
            <p className="text-xs text-muted-foreground">Printed under the invoice number. Empty uses the project name.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="billToName">Bill to (person)</Label>
              <Input id="billToName" name="billToName" placeholder="Contact name" defaultValue={invoice?.billToName} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reference">Reference</Label>
              <Input
                id="reference"
                name="reference"
                placeholder="Proposal, 17 Nov 2026"
                defaultValue={invoice?.reference}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="type">Type</Label>
              <Select id="type" name="type" defaultValue={invoice?.type ?? initialType ?? "one_off"}>
                {TYPE_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Input id="currency" name="currency" value={currency} onChange={(event) => setCurrency(event.target.value)} required />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Line items</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="max-w-[220px] space-y-2">
            <Label htmlFor="unit">Bill by</Label>
            <Select id="unit" name="unit" value={unit} onChange={(e) => setUnit(e.target.value as InvoiceUnit)}>
              <option value="hours">Hours and rate</option>
              <option value="qty">Quantity and price</option>
            </Select>
          </div>

          {rows.map((row, i) => (
            <fieldset key={row.key} className="space-y-3 rounded-lg border border-border p-3">
              <legend className="px-1 text-xs text-muted-foreground">Item {i + 1}</legend>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor={`item-${row.key}-description`} className="text-xs">
                    Description
                  </Label>
                  <Input
                    id={`item-${row.key}-description`}
                    name="lineItemDescription"
                    placeholder="Design phase"
                    defaultValue={row.description}
                    required
                  />
                </div>
                <div className="w-full space-y-1.5 sm:w-24">
                  <Label htmlFor={`item-${row.key}-qty`} className="text-xs">
                    {isHours ? "Hours" : "Qty"}
                  </Label>
                  <Input
                    id={`item-${row.key}-qty`}
                    name="lineItemQty"
                    type="number"
                    min={0}
                    step="0.01"
                    defaultValue={row.qty ?? 1}
                    required
                  />
                </div>
                <div className="w-full space-y-1.5 sm:w-32">
                  <Label htmlFor={`item-${row.key}-price`} className="text-xs">
                    {isHours ? "Rate per hour" : "Unit price"}
                  </Label>
                  <Input
                    id={`item-${row.key}-price`}
                    name="lineItemUnitPrice"
                    type="number"
                    min={0}
                    step={currencyStep}
                    defaultValue={row.unitPrice}
                    required
                  />
                </div>
                {rows.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove item ${i + 1}`}
                    onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`item-${row.key}-detail`} className="text-xs">
                  What it covers (optional)
                </Label>
                <Textarea
                  id={`item-${row.key}-detail`}
                  name="lineItemDetail"
                  className="h-20"
                  defaultValue={row.detail}
                />
              </div>
            </fieldset>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setRows([...rows, { key: nextKey }]);
              setNextKey(nextKey + 1);
            }}
          >
            <Plus className="size-3.5" />
            Add item
          </Button>

          <div className="grid max-w-[340px] grid-cols-2 gap-3 pt-2">
            <div className="space-y-2">
              <Label htmlFor="discountPercent">Discount (%)</Label>
              <Input
                id="discountPercent"
                name="discountPercent"
                type="number"
                min={0}
                max={100}
                step="0.01"
                defaultValue={invoice?.discountPercent ?? 0}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tax">Tax amount</Label>
              <Input id="tax" name="tax" type="number" min={0} step={currencyStep} defaultValue={invoice?.tax ?? 0} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How the client can pay</CardTitle>
        </CardHeader>
        <CardContent>
          <PaymentMethodFields
            currency={currency}
            setup={paymentSetup}
            ticked={invoice?.paymentMethods ?? paymentSetup.defaults}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dates, terms & notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div className="space-y-2">
              <Label htmlFor="issueDate">Issue date</Label>
              <Input id="issueDate" name="issueDate" type="date" defaultValue={defaults.issueDate} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate">{dueOnReceipt ? "Reminders start after" : "Due date"}</Label>
              <Input id="dueDate" name="dueDate" type="date" defaultValue={defaults.dueDate} required />
            </div>
          </div>
          <div className="space-y-1">
            <label className="flex items-center gap-2 text-sm text-ink-secondary">
              <Checkbox
                name="dueOnReceipt"
                checked={dueOnReceipt}
                onCheckedChange={(checked) => setDueOnReceipt(checked === true)}
              />
              Due upon receipt
            </label>
            {dueOnReceipt && (
              <p className="text-xs text-muted-foreground">
                The client sees "Due upon receipt". The date above only decides when the invoice counts as overdue.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="terms">Terms (one per line)</Label>
            <Textarea id="terms" name="terms" className="h-32" defaultValue={defaults.terms.join("\n")} />
            <p className="text-xs text-muted-foreground">
              {"{client}"} becomes the client's name and {"{due}"} becomes "upon receipt" or "by" the due date.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional, shown to the client)</Label>
            <Textarea id="notes" name="notes" className="h-20" defaultValue={invoice?.notes} />
          </div>
          {children}
        </CardContent>
      </Card>
    </>
  );
}
