import { useEffect } from "react";
import { useFetcher } from "react-router";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { PaymentMethodFields } from "~/components/admin/payment-method-fields";
import { splitLines } from "~/lib/invoice-form";
import { parsePaymentMethods, paymentSetup } from "~/lib/payment-methods";
import type { InvoiceSettings } from "~/lib/types";

type TextField = Exclude<
  keyof InvoiceSettings,
  "defaultTerms" | "paymentNotes" | "defaultPaymentMethods" | "configuredMethods"
>;

const COMPANY_FIELDS: [TextField, string][] = [
  ["companyName", "Company name"],
  ["companyAddress", "Address"],
  ["companyEmail", "Email"],
  ["companyPhone", "Phone"],
];

const ACCOUNT_FIELDS: [TextField, string][] = [
  ["paymentHeading", "Heading"],
  ["paymentCurrency", "Account currency"],
  ["accountHolder", "Account holder"],
  ["accountType", "Account type"],
  ["routingNumber", "Routing number"],
  ["swiftBic", "Swift / BIC"],
  ["accountNumber", "Account number"],
];

const TEXT_FIELDS: TextField[] = [
  ...[...COMPANY_FIELDS, ...ACCOUNT_FIELDS].map(([name]) => name),
  "paymentHint",
  "wiseLink",
  "paypalLink",
  "otherName",
  "otherLink",
  "closingLine",
];

export function parseInvoiceSettings(formData: FormData): Omit<InvoiceSettings, "configuredMethods" | "paypalCurrencies" | "stripeCurrencies"> {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  return {
    ...(Object.fromEntries(TEXT_FIELDS.map((name) => [name, text(name)])) as Record<TextField, string>),
    paymentNotes: splitLines(text("paymentNotes")).join("\n"),
    defaultTerms: splitLines(text("defaultTerms")),
    defaultPaymentMethods: parsePaymentMethods(formData),
  };
}

/** What every invoice PDF says about us. Posts intent=invoice-settings to /cpadmin/settings. */
export function InvoiceSettingsForm({ settings }: { settings: InvoiceSettings }) {
  const fetcher = useFetcher<{ ok?: boolean; error?: string }>();
  const isSaving = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.ok) toast.success("Invoice details saved.");
      else if (fetcher.data.error) toast.error(fetcher.data.error);
    }
  }, [fetcher.state, fetcher.data]);

  const input = ([name, label]: [TextField, string], placeholder?: string) => (
    <div key={name} className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} defaultValue={settings[name]} placeholder={placeholder} autoComplete="off" />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Invoice & payment details</CardTitle>
        <CardDescription>
          Printed on every invoice PDF, including ones already sent. Only admins can see or change this form.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <fetcher.Form method="post" className="space-y-6">
          <input type="hidden" name="intent" value="invoice-settings" />

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-ink-secondary">From</legend>
            <div className="grid gap-3 sm:grid-cols-2">{COMPANY_FIELDS.map((field) => input(field))}</div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-ink-secondary">Bank transfer</legend>
            {!settings.accountNumber && (
              <p className="text-xs text-warning-ink">
                No account number saved yet, so invoices leave out the bank details.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">{ACCOUNT_FIELDS.map((field) => input(field))}</div>
            <p className="text-xs text-muted-foreground">Invoices in a different currency don't show this account.</p>
            {input(["paymentHint", "Small print under the account"])}
            <div className="space-y-2">
              <Label htmlFor="paymentNotes">Text in the black "Pay" box (one sentence per line)</Label>
              <Textarea
                id="paymentNotes"
                name="paymentNotes"
                className="h-20"
                defaultValue={settings.paymentNotes}
              />
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-ink-secondary">Online payment</legend>
            <p className="text-xs text-muted-foreground">
              Each one becomes a button on the invoice. Stripe and PayPal take their fee out of what you receive.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {input(["wiseLink", "Wise link"], "https://wise.com/pay/business/yourname")}
              {input(["paypalLink", "PayPal.Me link"], "https://paypal.me/yourname")}
              {input(["otherName", "Another method: name"], "Payoneer")}
              {input(["otherLink", "Another method: link"], "https://")}
            </div>
            <p className="text-xs text-ink-secondary">
              {settings.configuredMethods.includes("card")
                ? "Card payments: Stripe is connected."
                : "Card payments: Stripe isn't connected. Its keys go in the backend server's .env file (STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET), not here."}
            </p>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-ink-secondary">Ticked on new invoices</legend>
            <PaymentMethodFields
              setup={paymentSetup(settings)}
              ticked={settings.defaultPaymentMethods}
              allowUnconfigured
            />
            <p className="text-xs text-muted-foreground">
              You can change this on each invoice. A method that isn't set up is never printed.
            </p>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium text-ink-secondary">Terms</legend>
            <div className="space-y-2">
              <Label htmlFor="defaultTerms">Default terms for new invoices (one per line)</Label>
              <Textarea
                id="defaultTerms"
                name="defaultTerms"
                className="h-32"
                defaultValue={settings.defaultTerms.join("\n")}
              />
              <p className="text-xs text-muted-foreground">
                {"{client}"} becomes the client's name and {"{due}"} becomes "upon receipt" or "by" the due date.
              </p>
            </div>
            {input(["closingLine", "Closing line"])}
          </fieldset>

          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save invoice details"}
          </Button>
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}
