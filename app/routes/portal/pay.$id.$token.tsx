import { Form, redirect, useActionData, useNavigation, useRevalidator } from "react-router";
import { CheckCircle2, CreditCard, XCircle } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import type { Route } from "./+types/pay.$id.$token";
import { apiFetch, ApiError, withClientContext } from "~/lib/api.server";
import type { PublicInvoice } from "~/lib/types";
import { Button } from "~/components/ui/button";
import weblaudLogo from "~/assets/weblaud-logo.svg";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export const headers = () => privateHeaders;

function invoicePath(id: string, token: string) {
  if (!/^[a-f\d]{24}$/i.test(id) || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return `/public/invoices/${id}/${token}`;
}

/**
 * Shared invoice payment page. The invoice link authorizes viewing its balance
 * and opening a checkout without a portal account.
 */
export function meta({ data }: Route.MetaArgs) {
  return [
    { title: data?.invoice ? `Pay invoice ${data.invoice.number} · Weblaud` : "Pay invoice · Weblaud" },
    // Never indexable: the URL is the credential.
    { name: "robots", content: "noindex, nofollow" },
  ];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const path = invoicePath(params.id, params.token);
  if (!path) return { invoice: null };
  try {
    const invoice = await withClientContext(request, () =>
      apiFetch<PublicInvoice>(path),
    );
    return { invoice };
  } catch (err) {
    if (err instanceof Response) throw err;
    // A mistyped or withdrawn link gets an explanation, not an error page.
    if (err instanceof ApiError && [400, 403, 404].includes(err.status)) return { invoice: null };
    throw err;
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const path = invoicePath(params.id, params.token);
  if (!path) return { error: "This payment link is no longer valid." };
  try {
    const { url } = await withClientContext(request, () =>
      apiFetch<{ url: string }>(`${path}/checkout`, { method: "POST" }),
    );
    throw redirect(url, { headers: privateHeaders });
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong. Please try again." };
  }
}

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default function PayInvoice({ loaderData }: Route.ComponentProps) {
  const { invoice } = loaderData;
  return (
    <div className="dark min-h-screen bg-black text-white font-sans">
      <header className="border-b border-white/10 px-4 sm:px-6 py-4">
        <img src={weblaudLogo} alt="Weblaud" className="h-6 w-auto" />
      </header>
      <main className="mx-auto w-full max-w-md px-4 py-10 sm:py-16">
        {invoice ? (
          <InvoiceState invoice={invoice} />
        ) : (
          <Message icon={<XCircle className="size-8 text-white/30" />} title="This payment link doesn't work">
            Check that you opened the whole link from the invoice, or email{" "}
            <a href="mailto:info@weblaud.com" className="text-primary-bright hover:underline">
              info@weblaud.com
            </a>
            .
          </Message>
        )}
      </main>
    </div>
  );
}

function InvoiceState({ invoice }: { invoice: PublicInvoice }) {
  const actionData = useActionData<typeof action>();
  const isBusy = useNavigation().state !== "idle";
  const { revalidate } = useRevalidator();
  useEffect(() => {
    if (invoice.checkout !== "pending") return;
    const timer = window.setInterval(revalidate, 8000);
    return () => window.clearInterval(timer);
  }, [invoice.checkout, revalidate]);

  if (invoice.state === "paid") {
    return (
      <Message icon={<CheckCircle2 className="size-8 text-emerald-400" />} title={`Invoice ${invoice.number} is paid`}>
        Thank you. There is nothing more to do.
      </Message>
    );
  }
  if (invoice.checkout === "pending") {
    return (
      <Message icon={<CreditCard className="size-8 text-white/60" />} title="Payment pending">
        Stripe is confirming the payment for invoice {invoice.number}. This page will update when the status changes.
      </Message>
    );
  }
  if (invoice.checkout === "review") {
    return (
      <Message icon={<XCircle className="size-8 text-amber-400" />} title="Payment needs review">
        Contact <a className="text-primary-bright underline" href="mailto:info@weblaud.com">Weblaud</a> before paying invoice {invoice.number} again.
      </Message>
    );
  }
  if (invoice.state === "closed") {
    return (
      <Message
        icon={<XCircle className="size-8 text-white/30" />}
        title={`Online payment is unavailable for invoice ${invoice.number}`}
      >
        It may have been cancelled, or it is paid another way. The latest copy of the invoice shows how, or email{" "}
        <a href="mailto:info@weblaud.com" className="text-primary-bright hover:underline">
          info@weblaud.com
        </a>
        .
      </Message>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6">
      <h1 className="text-sm text-white/50">Invoice {invoice.number}</h1>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{money(invoice.amountDue, invoice.currency)}</p>
      <p className="mt-1 text-sm text-white/50">Due to Weblaud LLC · {invoice.currency}</p>

      {invoice.checkout === "failed" && (
        <p role="status" className="mt-5 rounded-lg border border-white/10 px-3 py-2 text-sm text-white/70">
          The previous checkout ended before payment was confirmed. You can try again.
        </p>
      )}
      {actionData?.error && (
        <p role="alert" className="mt-5 text-sm text-red-400">
          {actionData.error}
        </p>
      )}

      <div className="mt-6 grid gap-2">
        {invoice.cardAvailable && (
          <Form method="post">
            <Button type="submit" size="lg" className="w-full" disabled={isBusy}>
              <CreditCard className="size-4" />
              {isBusy ? "Opening Stripe..." : invoice.checkout === "active" ? "Resume card payment" : "Pay by card"}
            </Button>
          </Form>
        )}
        {invoice.links.map(({ method, url, label }) => (
          <Button key={method} variant="outline" size="lg" asChild>
            <a href={url} rel="noreferrer">{label}</a>
          </Button>
        ))}
      </div>
    </div>
  );
}

function Message({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
      {icon}
      <h1 className="mt-3 text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-white/60">{children}</p>
    </div>
  );
}
