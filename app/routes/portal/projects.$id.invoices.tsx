import { Link } from "react-router";
import { redirect, useOutletContext } from "react-router";
import type { Route } from "./+types/projects.$id.invoices";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callPortalApi } from "~/lib/portal.server";
import type { Invoice } from "~/lib/types";
import type { ProjectWorkspaceContext } from "./projects.$id";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { EmptyState } from "~/components/admin/empty-state";
import { PayButtons } from "~/components/portal/pay-buttons";
import { Receipt, Download } from "lucide-react";
import { formatDate } from "~/lib/dates";

export async function loader({ request, params }: Route.LoaderArgs) {
  const invoices = await callPortalApi(request, (accessToken) =>
    apiFetch<Invoice[]>(`/portal/projects/${params.id}/invoices`, { accessToken }),
  );
  return { invoices };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const id = String(formData.get("id"));

  try {
    const { url } = await callPortalApi(request, (accessToken) =>
      apiFetch<{ url: string }>(`/portal/invoices/${id}/checkout`, { method: "POST", accessToken }),
    );
    // Stripe's URL is off-origin — redirect() just sets Location, which the
    // browser follows the same way for an external host as an internal path.
    throw redirect(url);
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
}

const STATUS_LABEL: Record<Invoice["status"], string> = {
  draft: "Draft",
  sent: "Awaiting payment",
  paid: "Paid",
  partially_paid: "Partially paid",
  overdue: "Overdue",
  void: "Void",
};

const STATUS_VARIANT: Record<
  Invoice["status"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  draft: "secondary",
  sent: "outline",
  paid: "default",
  partially_paid: "outline",
  overdue: "destructive",
  void: "destructive",
};

export default function PortalProjectInvoices({ loaderData }: Route.ComponentProps) {
  const { invoices } = loaderData;
  const { user } = useOutletContext<ProjectWorkspaceContext>();
  const canPay = user.role === "admin" || user.orgRole === "client_admin";

  if (invoices.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card shadow-surface">
        <EmptyState
          icon={Receipt}
          title="No invoices yet"
          description="Invoices for this project will show up here once raised."
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {invoices.map((invoice) => (
        <div
          id={"record-" + invoice._id}
          key={invoice._id}
          className="rounded-xl border border-border bg-card shadow-surface p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium text-foreground">{invoice.number}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Due {invoice.dueOnReceipt ? "upon receipt" : formatDate(invoice.dueDate)}
              </p>
            </div>
            <Badge variant={STATUS_VARIANT[invoice.status]}>{STATUS_LABEL[invoice.status]}</Badge>
          </div>

          <p className="text-lg font-semibold text-foreground mt-2">
            {invoice.total.toFixed(2)} {invoice.currency}
          </p>

          <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={`/portal/invoices/${invoice._id}/history`}>Payment history</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <a href={`/portal/invoices/${invoice._id}/pdf`} target="_blank" rel="noreferrer">
                <Download className="size-3.5" />
                PDF
              </a>
            </Button>
            {canPay && <PayButtons invoice={invoice} />}
          </div>
        </div>
      ))}
    </div>
  );
}
