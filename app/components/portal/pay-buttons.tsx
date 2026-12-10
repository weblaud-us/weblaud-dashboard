import { useEffect } from "react";
import { useFetcher } from "react-router";
import { toast } from "sonner";
import { CreditCard, ExternalLink, Landmark } from "lucide-react";
import { Button } from "~/components/ui/button";
import type { Invoice } from "~/lib/types";

/**
 * One button per way to pay the admin ticked on this invoice. The backend
 * decides which apply (InvoiceService.withPayLinks) and sends none for an
 * invoice that can't be paid. Card posts the invoice id to the current route,
 * whose action opens the Stripe checkout; the rest are plain links.
 */
export function PayButtons({ invoice }: { invoice: Invoice }) {
  return <>
    {invoice.bankTransferAvailable && (
      <Button asChild size="sm" variant="outline">
        <a href={`/portal/invoices/${invoice._id}/pdf`} target="_blank" rel="noreferrer">
          <Landmark className="size-3.5" /> Bank transfer instructions
        </a>
      </Button>
    )}
    {invoice.payLinks?.map(({ method, label, url }) =>
    method === "card" ? (
      <CardButton key={method} invoiceId={invoice._id} label={label} />
    ) : (
      <Button key={method} asChild size="sm" variant="outline">
        <a href={url} target="_blank" rel="noreferrer">
          <ExternalLink className="size-3.5" />
          {label}
        </a>
      </Button>
    ),
    )}
  </>;
}

function CardButton({ invoiceId, label }: { invoiceId: string; label: string }) {
  const fetcher = useFetcher<{ error?: string }>();
  const isBusy = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.error) toast.error(fetcher.data.error);
  }, [fetcher.state, fetcher.data]);

  return (
    <fetcher.Form method="post">
      <input type="hidden" name="id" value={invoiceId} />
      <Button type="submit" size="sm" disabled={isBusy}>
        <CreditCard className="size-3.5" />
        {isBusy ? "Redirecting..." : label}
      </Button>
    </fetcher.Form>
  );
}
