import { outstandingByCurrency } from "~/lib/portal-progress";
import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch, invoiceStatuses as INVOICE_STATUS_LABEL } from "~/lib/attention";
import { Link, redirect } from "react-router";
import type { Route } from "./+types/billing";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callPortalApi, requirePortalUser } from "~/lib/portal.server";
import { projectPath } from "~/lib/portal-paths";
import type { Contract, Invoice } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { EmptyState } from "~/components/admin/empty-state";
import { PayButtons } from "~/components/portal/pay-buttons";
import { Receipt, Download, FileSignature, ExternalLink } from "lucide-react";
import { formatDate } from "~/lib/dates";
import { CLIENT_STATUS_LABEL, STATUS_VARIANT, documentTypeLabel } from "~/lib/documents";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requirePortalUser(request);
  const [invoices, contracts] = await Promise.all([
    callPortalApi(request, (accessToken) =>
      apiFetch<Invoice[]>("/portal/invoices", { accessToken }),
    ),
    callPortalApi(request, (accessToken) =>
      apiFetch<Contract[]>("/portal/contracts", { accessToken }),
    ),
  ]);
  return { user, invoices, contracts };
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

const INVOICE_STATUS_VARIANT: Record<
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

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

function projectRef(ref: Invoice["project"] | Contract["project"]) {
  return ref && typeof ref === "object" ? ref : undefined;
}

export default function PortalBilling({ loaderData }: Route.ComponentProps) {
  const { user, invoices, contracts } = loaderData;
  const canPay = user.role === "admin" || user.orgRole === "client_admin";
  const outstanding = outstandingByCurrency(invoices);
  const filters = useAttentionFilter("invoices");
  const visible = invoices.filter(
    (invoice) =>
      (!filters.status || filters.status === invoice.status) &&
      matchesSearch(filters.query, invoice.number, projectRef(invoice.project)?.name),
  );

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground tracking-tight">Billing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Every invoice and contract across your projects, in one place.
        </p>
      </div>

      {outstanding.length > 0 && (
        <div className="mb-8 rounded-xl border border-primary/25 bg-primary/[0.06] p-5">
          <p className="text-sm font-medium text-foreground mb-2">Outstanding</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            {outstanding.map(([currency, amount]) => (
              <p key={currency} className="text-2xl font-semibold text-foreground tabular-nums">
                {money(amount, currency)}
              </p>
            ))}
          </div>
        </div>
      )}

      <div className="mb-10">
        <h2 className="text-sm font-medium text-foreground mb-4">Invoices</h2>
        {invoices.length > 0 && (invoices.length > 1 || filters.status || filters.query) && (
          <RecordFilters
            filters={filters}
            placeholder="Search number or project"
            shown={visible.length}
            total={invoices.length}
            available={new Set(invoices.map((invoice) => invoice.status))}
          />
        )}
        {invoices.length === 0 ? (
          <div className="rounded-xl border border-border bg-card shadow-surface">
            <EmptyState
              icon={Receipt}
              title="No invoices yet"
              description="Invoices will show up here once raised."
            />
          </div>
        ) : visible.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
            No invoices match these filters.
          </p>
        ) : (
          <div className="space-y-3">
            {visible.map((invoice) => {
              const project = projectRef(invoice.project);
              return (
                <div
                  id={"record-" + invoice._id}
                  key={invoice._id}
                  className="rounded-xl border border-border bg-card shadow-surface p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">
                      <p className="font-medium text-foreground">{invoice.number}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {project && <>{project.name} &middot; </>}
                        Due {invoice.dueOnReceipt ? "upon receipt" : formatDate(invoice.dueDate)}
                      </p>
                    </div>
                    <Badge variant={INVOICE_STATUS_VARIANT[invoice.status]}>
                      {INVOICE_STATUS_LABEL[invoice.status]}
                    </Badge>
                  </div>

                  <p className="text-lg font-semibold text-foreground mt-2">
                    {invoice.total.toFixed(2)} {invoice.currency}
                    {invoice.status === "partially_paid" && (
                      <span className="text-sm font-normal text-muted-foreground">
                        {" "}
                        &middot; {(invoice.total - (invoice.amountPaid ?? 0)).toFixed(2)}{" "}
                        {invoice.currency} remaining
                      </span>
                    )}
                  </p>

                  <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/portal/invoices/${invoice._id}/history`}>Payment history</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a
                        href={`/portal/invoices/${invoice._id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download className="size-3.5" />
                        PDF
                      </a>
                    </Button>
                    {canPay && <PayButtons invoice={invoice} />}
                    {project && (
                      <Link
                        to={projectPath(project._id, "invoices")}
                        className="text-xs text-muted-foreground hover:text-foreground transition-colors ml-auto"
                      >
                        View in project
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2 className="text-sm font-medium text-foreground mb-4">Contracts</h2>
        {contracts.length === 0 ? (
          <div className="rounded-xl border border-border bg-card shadow-surface">
            <EmptyState
              icon={FileSignature}
              title="No contracts yet"
              description="Contracts will show up here once sent."
            />
          </div>
        ) : (
          <div className="space-y-3">
            {contracts.map((contract) => {
              const project = projectRef(contract.project);
              return (
                <div
                  key={contract._id}
                  className="rounded-xl border border-border bg-card shadow-surface p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="font-medium text-foreground [overflow-wrap:anywhere]">
                      {contract.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {documentTypeLabel(contract.type)} &middot; {project?.name ?? "Account-wide"}{" "}
                      &middot; v{contract.version}
                    </p>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-3">
                    <Badge
                      variant={STATUS_VARIANT[contract.status]}
                      className="max-w-full whitespace-normal"
                    >
                      {CLIENT_STATUS_LABEL[contract.status]}
                    </Badge>
                    {project ? (
                      <Link
                        to={projectPath(project._id, "contract")}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <ExternalLink className="size-3" />
                        Open
                      </Link>
                    ) : (
                      // Account-level documents belong to no project, so they
                      // open on the portal's documents page — where they can
                      // also be signed, which a bare PDF link can't do.
                      <Link
                        to="/portal/documents"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <ExternalLink className="size-3" />
                        Open
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
