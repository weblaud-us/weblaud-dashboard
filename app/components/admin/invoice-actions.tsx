import { Link } from "react-router";
import { Ban, CheckCircle2, Download, Send } from "lucide-react";
import type { Invoice } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { ConfirmAction } from "./confirm-action";

export function InvoiceActions({
  invoice,
  detail = false,
}: {
  invoice: Pick<Invoice, "_id" | "number" | "status" | "currency" | "total" | "hasPaymentMethod">;
  detail?: boolean;
}) {
  const { _id, number, status, currency, total } = invoice;
  const draft = status === "draft";
  // Only the detail endpoint includes the resolved payment method availability.
  const needsArrangement = detail && draft && total > 0 && !invoice.hasPaymentMethod;
  const canSettle =
    status === "sent" || status === "overdue" || (detail && status === "partially_paid");
  const url = `/cpadmin/invoices/${_id}`;
  const totalLabel = `${total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
  return (
    <div className={`flex flex-wrap items-center gap-2 ${detail ? "" : "justify-end"}`}>
      <Button asChild size="sm" variant={detail ? "outline" : "ghost"}>
        <a
          href={`${url}/pdf`}
          target="_blank"
          rel="noreferrer"
          aria-label={`View PDF for ${number}`}
        >
          <Download className="size-3.5" />
          {detail && (draft ? "Preview PDF" : "PDF")}
        </a>
      </Button>
      {draft && (
        <ConfirmAction
          id={_id}
          intent="send"
          label="Send invoice"
          title={`Send invoice ${number}?`}
          description={`The client will receive this invoice for ${totalLabel}.`}
          confirmSeparatePayment={needsArrangement}
          recovery={
            !detail && (
              <Link className="inline-block text-primary underline" to={url}>
                Review invoice and payment settings
              </Link>
            )
          }
        >
          <Send className="size-3.5" /> Send
        </ConfirmAction>
      )}
      {canSettle && (
        <ConfirmAction
          id={_id}
          intent="mark-paid"
          label="Mark fully paid"
          title={`Mark ${number} as paid?`}
          description={`This records the remaining balance of invoice ${number} as paid. Confirm only if you have received the full payment.`}
        >
          <CheckCircle2 className="size-3.5" /> {detail ? "Mark fully paid" : "Mark paid"}
        </ConfirmAction>
      )}
      {status !== "void" && status !== "paid" && (
        <ConfirmAction
          id={_id}
          intent="void"
          label="Void invoice"
          title={`Void invoice ${number}?`}
          description={`This cancels the invoice for ${totalLabel}. The client will no longer be able to pay it.`}
        >
          <Ban className="size-3.5" /> Void
        </ConfirmAction>
      )}
    </div>
  );
}
