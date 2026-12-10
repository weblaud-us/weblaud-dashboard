import { data, Form, Link, useActionData, useFetcher, useNavigation } from "react-router";
import { useState } from "react";
import type { Route } from "./+types/$id";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { parseInvoiceForm } from "~/lib/invoice-form";
import { parsePaymentMethods, paymentSetup, type PaymentSetup } from "~/lib/payment-methods";
import type { ClientProject, Invoice, InvoiceSettings, Organization, Payment } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";
import { InvoiceFields } from "~/components/admin/invoice-fields";
import { PaymentMethodFields } from "~/components/admin/payment-method-fields";
import { Download, Send, CheckCircle2, Ban } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { LocalTime } from "~/components/ui/local-time";

export async function loader({ request, params }: Route.LoaderArgs) {
  const [invoice, payments, settings] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<Invoice>(`/invoices/${params.id}`, { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<Payment[]>(`/invoices/${params.id}/payments`, { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<InvoiceSettings>("/invoice-settings", { accessToken }),
    ),
  ]);
  return { invoice, payments, setup: paymentSetup(settings) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));

  try {
    if (intent === "save") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${params.id}`, {
          method: "PATCH",
          accessToken,
          body: parseInvoiceForm(formData),
        }),
      );
      return { ok: true };
    }

    if (intent === "payment-methods") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${params.id}/payment-methods`, {
          method: "PATCH",
          accessToken,
          body: { paymentMethods: parsePaymentMethods(formData) },
        }),
      );
      return { ok: true };
    }

    if (intent === "record-payment") {
      const amount = Number(formData.get("amount") ?? 0);
      const note = String(formData.get("note") ?? "");
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${params.id}/record-payment`, {
          method: "POST",
          accessToken,
          body: { amount, note: note || undefined },
        }),
      );
      return { ok: true };
    }

    if (intent === "send") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${params.id}/send`, { method: "POST", accessToken,
          body: { paymentArrangedSeparately: formData.get("paymentArrangedSeparately") === "on" },
        }),
      );
      return { ok: true };
    }

    if (intent === "replace-payment-link") {
      const { url } = await callAdminApi(request, (accessToken) =>
        apiFetch<{ url?: string }>(`/invoices/${params.id}/replace-payment-link`, { method: "POST", accessToken }),
      );
      return data({ paymentUrl: url }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (intent === "mark-paid") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${params.id}/mark-paid`, { method: "POST", accessToken }),
      );
      return { ok: true };
    }

    if (intent === "void") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${params.id}/void`, { method: "POST", accessToken }),
      );
      return { ok: true };
    }

    return { error: "Unknown action." };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
}

const STATUS_LABEL: Record<Invoice["status"], string> = {
  draft: "Draft",
  sent: "Sent",
  paid: "Paid",
  partially_paid: "Partially paid",
  overdue: "Overdue",
  void: "Void",
};

const STATUS_VARIANT: Record<Invoice["status"], "default" | "secondary" | "outline" | "destructive"> = {
  draft: "secondary",
  sent: "outline",
  paid: "default",
  partially_paid: "outline",
  overdue: "destructive",
  void: "destructive",
};

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

function StatusActions({ invoice }: { invoice: Invoice }) {
  const fetcher = useFetcher<typeof action>();
  const isBusy = fetcher.state !== "idle";
  const canSettle = invoice.status === "sent" || invoice.status === "overdue" || invoice.status === "partially_paid";
  const needsArrangement = invoice.status === "draft" && invoice.total > 0 && !invoice.hasPaymentMethod;
  const [arranged, setArranged] = useState(false);

  return (
    <div className="flex flex-wrap items-start gap-2">
      <Button asChild variant="outline" size="sm">
        <a href={`/cpadmin/invoices/${invoice._id}/pdf`} target="_blank" rel="noreferrer">
          <Download className="size-3.5" />
          {invoice.status === "draft" ? "Preview PDF" : "PDF"}
        </a>
      </Button>
      {invoice.status === "draft" && (
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="send" />
          <Button type="submit" size="sm" variant="outline" disabled={isBusy || (needsArrangement && !arranged)}>
            <Send className="size-3.5" />
            Send
          </Button>
          {needsArrangement && (
            <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-white/70">
              <input type="checkbox" name="paymentArrangedSeparately" checked={arranged}
                onChange={(event) => setArranged(event.target.checked)} />
              No payment method is available. I arranged payment separately.
            </label>
          )}
        </fetcher.Form>
      )}
      {fetcher.data && "error" in fetcher.data && (
        <p className="basis-full text-sm text-red-400" role="alert">{fetcher.data.error}</p>
      )}
      {canSettle && (
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="mark-paid" />
          <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
            <CheckCircle2 className="size-3.5" />
            Mark fully paid
          </Button>
        </fetcher.Form>
      )}
      {invoice.status !== "paid" && invoice.status !== "void" && (
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="void" />
          <Button type="submit" size="sm" variant="destructive" disabled={isBusy}>
            <Ban className="size-3.5" />
            Void
          </Button>
        </fetcher.Form>
      )}
    </div>
  );
}

function RecordPaymentForm({ invoice, paidToDate }: { invoice: Invoice; paidToDate: number }) {
  const fetcher = useFetcher<typeof action>();
  const isBusy = fetcher.state !== "idle";
  const remaining = Math.max(0, invoice.total - paidToDate);
  const canRecord = ["sent", "overdue", "partially_paid"].includes(invoice.status);

  if (!canRecord) return null;

  return (
    <fetcher.Form method="post" className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="intent" value="record-payment" />
      <div className="space-y-1.5">
        <Label htmlFor="amount" className="text-xs">Amount received</Label>
        <Input
          id="amount"
          name="amount"
          type="number"
          min={0.01}
          step="0.01"
          max={remaining}
          defaultValue={remaining}
          className="w-32"
          required
        />
      </div>
      <div className="space-y-1.5 flex-1 min-w-[160px]">
        <Label htmlFor="note" className="text-xs">Note (optional)</Label>
        <Input id="note" name="note" placeholder="e.g. wire transfer ref #1234" />
      </div>
      <Button type="submit" size="sm" disabled={isBusy}>
        {isBusy ? "Recording..." : "Record payment"}
      </Button>
      {fetcher.data && "error" in fetcher.data && fetcher.data.error && (
        <p className="text-red-400 text-xs w-full">{fetcher.data.error}</p>
      )}
    </fetcher.Form>
  );
}

function PaymentMethodsCard({ invoice, setup }: { invoice: Invoice; setup: PaymentSetup }) {
  const fetcher = useFetcher<typeof action>();
  const linkFetcher = useFetcher<typeof action>();
  const isBusy = fetcher.state !== "idle";
  const paymentUrl = linkFetcher.data && "paymentUrl" in linkFetcher.data ? linkFetcher.data.paymentUrl : undefined;

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base">How the client can pay</CardTitle>
      </CardHeader>
      <CardContent>
        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="intent" value="payment-methods" />
          <PaymentMethodFields setup={setup} ticked={invoice.paymentMethods ?? setup.defaults} currency={invoice.currency} />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" variant="outline" disabled={isBusy}>
              {isBusy ? "Saving..." : "Save payment methods"}
            </Button>
            <p className="text-xs text-white/40" role="status">
              {fetcher.data && "error" in fetcher.data && fetcher.data.error ? (
                <span className="text-red-400">{fetcher.data.error}</span>
              ) : fetcher.data && "ok" in fetcher.data && !isBusy ? (
                "Saved. Download the PDF again to send the client the new version."
              ) : (
                "Changes the portal now, and the PDF the next time it is downloaded."
              )}
            </p>
          </div>
        </fetcher.Form>
        {invoice.canReplacePaymentLink && (
          <linkFetcher.Form method="post" className="mt-4 space-y-2" onSubmit={(event) => {
            if (!window.confirm("Replace this link? Previously shared online payment links will stop working.")) event.preventDefault();
          }}>
            <input type="hidden" name="intent" value="replace-payment-link" />
            <Button type="submit" size="sm" variant="outline" disabled={linkFetcher.state !== "idle"}>
              Replace shared payment link
            </Button>
            {paymentUrl && (
              <div>
                <Label htmlFor="replacement-payment-link">New payment link</Label>
                <Input id="replacement-payment-link" value={paymentUrl} readOnly onFocus={(event) => event.target.select()} />
              </div>
            )}
            {linkFetcher.data && "error" in linkFetcher.data && (
              <p role="alert" className="text-sm text-red-400">{linkFetcher.data.error}</p>
            )}
          </linkFetcher.Form>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminInvoiceDetail({ loaderData }: Route.ComponentProps) {
  const { invoice, payments, setup } = loaderData;
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting" && navigation.formData?.get("intent") === "save";
  const isDraft = invoice.status === "draft";

  const org = invoice.organization as Organization;
  const project = invoice.project as ClientProject;

  const paidToDate = payments
    .filter((p) => p.status === "succeeded" && !p.needsRefund)
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="max-w-3xl">
      <AdminPageHeader
        title={invoice.number}
        description={`${org?.name ?? "—"} · ${project?.name ?? "—"}`}
        backTo="/cpadmin/invoices"
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={STATUS_VARIANT[invoice.status]}>{STATUS_LABEL[invoice.status]}</Badge>
          </div>
        }
      />

      <div className="mb-6">
        <StatusActions invoice={invoice} />
      </div>

      {(invoice.status === "sent" || invoice.status === "overdue" || invoice.status === "partially_paid") && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">Record a payment</CardTitle>
          </CardHeader>
          <CardContent>
            <RecordPaymentForm invoice={invoice} paidToDate={paidToDate} />
          </CardContent>
        </Card>
      )}

      {["sent", "overdue", "partially_paid"].includes(invoice.status) && (
        <PaymentMethodsCard invoice={invoice} setup={setup} />
      )}

      {payments.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">Payment history</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-white/60">Date</TableHead>
                  <TableHead className="text-white/60">Amount</TableHead>
                  <TableHead className="text-white/60">Method</TableHead>
                  <TableHead className="text-white/60">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p._id} className="border-white/10">
                    <TableCell className="text-white/50"><LocalTime value={p.createdAt} withTime /></TableCell>
                    <TableCell className="text-white">{money(p.amount, p.currency)}</TableCell>
                    <TableCell className="text-white/50 capitalize">{p.provider}</TableCell>
                    <TableCell>
                      <Badge variant={p.status === "succeeded" ? "default" : p.status === "failed" ? "destructive" : "secondary"}>
                        {p.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p className="px-4 py-3 text-xs text-white/40 border-t border-white/10">
              {money(paidToDate, invoice.currency)} received of {money(invoice.total, invoice.currency)} total.
            </p>
          </CardContent>
        </Card>
      )}

      {!isDraft ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Line items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invoice.lineItems.map((item, i) => (
              <div key={i} className="flex items-center justify-between text-sm border-b border-white/5 pb-2 last:border-0">
                <div className="min-w-0 pr-4">
                  <p className="text-white/70">{item.description}</p>
                  {item.detail && <p className="text-xs text-white/40 whitespace-pre-wrap">{item.detail}</p>}
                </div>
                <span className="shrink-0 text-white/50">
                  {item.qty} × {money(item.unitPrice, invoice.currency)} = {money(item.amount ?? item.qty * item.unitPrice, invoice.currency)}
                </span>
              </div>
            ))}
            <div className="pt-2 space-y-1 text-sm">
              <div className="flex justify-between text-white/50">
                <span>Subtotal</span>
                <span>{money(invoice.subtotal, invoice.currency)}</span>
              </div>
              {Boolean(invoice.discount) && (
                <div className="flex justify-between text-white/50">
                  <span>Discount ({invoice.discountPercent}%)</span>
                  <span>−{money(invoice.discount ?? 0, invoice.currency)}</span>
                </div>
              )}
              {invoice.tax > 0 && (
                <div className="flex justify-between text-white/50">
                  <span>Tax</span>
                  <span>{money(invoice.tax, invoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-white font-medium text-base pt-1">
                <span>Total</span>
                <span>{money(invoice.total, invoice.currency)}</span>
              </div>
            </div>
            {invoice.notes && <p className="text-xs text-white/40 pt-2 whitespace-pre-wrap">{invoice.notes}</p>}
            <p className="text-xs text-white/30 pt-2">
              Only a draft invoice can be edited — void this one and raise a new one instead.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Form method="post" className="space-y-6">
          <input type="hidden" name="intent" value="save" />

          <InvoiceFields
            invoice={invoice}
            defaults={{
              issueDate: invoice.issueDate.slice(0, 10),
              dueDate: invoice.dueDate.slice(0, 10),
              terms: invoice.terms ?? [],
            }}
            paymentSetup={setup}
          />

          {actionData && "error" in actionData && actionData.error && (
            <p className="text-red-400 text-sm">{actionData.error}</p>
          )}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </Form>
      )}

      <p className="mt-6">
        <Link to="/cpadmin/invoices" className="text-xs text-white/40 hover:text-white/70 transition-colors">
          ← Back to invoices
        </Link>
      </p>
    </div>
  );
}
