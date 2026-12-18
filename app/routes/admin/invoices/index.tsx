import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch, attentionFilters } from "~/lib/attention";
import { Link } from "react-router";
import type { Route } from "./+types/index";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { ClientProject, Invoice, Organization } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { InvoiceActions } from "~/components/admin/invoice-actions";
import { Receipt, Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

type InvoiceRow = Pick<Invoice, "_id" | "number" | "billToName" | "status" | "total" | "currency"> & {
  organization: Pick<Organization, "_id" | "name"> | null;
  project: Pick<ClientProject, "_id" | "name"> | null;
};

export async function loader({ request }: Route.LoaderArgs) {
  const invoices = await callAdminApi(request, (accessToken) =>
    apiFetch<InvoiceRow[]>("/invoices?view=list", { accessToken }),
  );
  return { invoices };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));
  const id = String(formData.get("id"));

  try {
    if (intent === "send") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${id}/send`, { method: "POST", accessToken }),
      );
    } else if (intent === "mark-paid") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${id}/mark-paid`, { method: "POST", accessToken }),
      );
    } else if (intent === "void") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/invoices/${id}/void`, { method: "POST", accessToken }),
      );
    }
    return { ok: true };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
}

const STATUS_LABEL = attentionFilters["invoices"];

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

export default function AdminInvoicesIndex({ loaderData }: Route.ComponentProps) {
  const { invoices } = loaderData;
  const filters = useAttentionFilter("invoices");
  const { query, status } = filters;
  const filtered = invoices
    .filter((item) => !status || item.status === status)
    .filter((inv) =>
      matchesSearch(
        query,
        inv.number,
        inv.billToName,
        inv.project?.name,
        inv.organization?.name,
      ),
    );

  return (
    <div>
      <AdminPageHeader
        title="Invoices"
        description="Bill clients and track payment status."
        actions={
          <Button asChild>
            <Link to="/cpadmin/invoices/new">
              <Plus className="size-4" />
              New Invoice
            </Link>
          </Button>
        }
      />

      {invoices.length > 0 && (
        <RecordFilters
          filters={filters}
          placeholder="Invoice, project or client"
          shown={filtered.length}
          total={invoices.length}
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {invoices.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No invoices yet"
            description="Create an invoice once a project is underway."
            action={
              <Button asChild size="sm">
                <Link to="/cpadmin/invoices/new">
                  <Plus className="size-4" />
                  New Invoice
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Number</TableHead>
                <TableHead className="text-ink-secondary">Organization</TableHead>
                <TableHead className="text-ink-secondary">Project</TableHead>
                <TableHead className="text-ink-secondary">Total</TableHead>
                <TableHead className="text-ink-secondary">Status</TableHead>
                <TableHead className="text-ink-secondary text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                    No results match these filters.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((invoice) => {
                const { organization: org, project } = invoice;
                return (
                  <TableRow key={invoice._id} className="border-border">
                    <TableCell mobileLabel="Number" className="text-foreground font-medium">
                      <Link
                        to={`/cpadmin/invoices/${invoice._id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {invoice.number}
                      </Link>
                    </TableCell>
                    <TableCell mobileLabel="Organization" className="text-muted-foreground">
                      {org?.name ?? "—"}
                    </TableCell>
                    <TableCell mobileLabel="Project" detail className="text-muted-foreground">
                      {project?.name ?? "—"}
                    </TableCell>
                    <TableCell mobileLabel="Total" className="text-ink-secondary">
                      {invoice.total.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      {invoice.currency}
                    </TableCell>
                    <TableCell mobileLabel="Status">
                      <Badge variant={STATUS_VARIANT[invoice.status]}>
                        {STATUS_LABEL[invoice.status]}
                      </Badge>
                    </TableCell>
                    <TableCell mobileLabel="Actions" className="text-right">
                      <InvoiceActions invoice={invoice} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
