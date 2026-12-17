import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch, attentionFilters } from "~/lib/attention";
import { Link } from "react-router";
import type { Route } from "./+types/change-requests";
import { apiFetch } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type {
  ChangeRequest,
  ChangeRequestProjectRef,
  Organization,
  UpdateAuthorRef,
} from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { Eye, Repeat } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

export async function loader({ request }: Route.LoaderArgs) {
  const changeRequests = await callAdminApi(request, (accessToken) =>
    apiFetch<ChangeRequest[]>("/change-requests", { accessToken }),
  );
  return { changeRequests };
}

const STATUS_LABEL = attentionFilters["change-requests"];

const STATUS_VARIANT: Record<
  ChangeRequest["status"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  requested: "outline",
  quoted: "outline",
  client_approved: "default",
  rejected: "destructive",
  invoiced: "secondary",
};

function projectRef(project: ChangeRequest["project"]) {
  return typeof project === "object" ? project : undefined;
}

function personName(ref: UpdateAuthorRef | string | undefined) {
  if (!ref) return "—";
  if (typeof ref === "string") return ref;
  return `${ref.firstName} ${ref.lastName}`.trim();
}

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

export default function AdminChangeRequests({ loaderData }: Route.ComponentProps) {
  const { changeRequests } = loaderData;
  const filters = useAttentionFilter("change-requests");
  const { query, status } = filters;
  const filtered = changeRequests
    .filter((item) => !status || item.status === status)
    .filter((c) => {
      const project = projectRef(c.project);
      const org = project?.organization;
      const orgName = typeof org === "object" ? (org as Organization)?.name : "";
      return matchesSearch(query, c.title, project?.name, orgName);
    });

  return (
    <div>
      <AdminPageHeader
        title="Change Requests"
        description="Track scope changes and quotes. Client approval creates a draft invoice for review."
      />

      {changeRequests.length > 0 && (
        <RecordFilters
          filters={filters}
          placeholder="Title, project or company"
          shown={filtered.length}
          total={changeRequests.length}
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {changeRequests.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="No change requests yet"
            description="PMs raise these from a project's Manage tab in the portal."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Title</TableHead>
                <TableHead className="text-ink-secondary">Project</TableHead>
                <TableHead className="text-ink-secondary">Price</TableHead>
                <TableHead className="text-ink-secondary">Requested by</TableHead>
                <TableHead className="text-ink-secondary">Status</TableHead>
                <TableHead className="text-ink-secondary">Invoice</TableHead>
                <TableHead className="text-ink-secondary text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                    No results match these filters.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((cr) => {
                const project = projectRef(cr.project);
                const org = project?.organization;
                const orgName = typeof org === "object" ? (org as Organization)?.name : undefined;
                return (
                  <TableRow key={cr._id} className="border-border">
                    <TableCell mobileLabel="Title">
                      <Link
                        to={`/cpadmin/change-requests/${cr._id}`}
                        className="text-foreground font-medium hover:text-primary-bright transition-colors"
                      >
                        {cr.title}
                      </Link>
                    </TableCell>
                    <TableCell mobileLabel="Project" className="text-muted-foreground">
                      {project ? (
                        <Link
                          to={`/cpadmin/client-projects/${project._id}`}
                          className="hover:text-foreground transition-colors"
                        >
                          {project.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                      {orgName && <span className="text-muted-foreground"> · {orgName}</span>}
                    </TableCell>
                    <TableCell mobileLabel="Price" className="text-ink-secondary">
                      {cr.status === "requested" ? (
                        <span className="text-muted-foreground">Not priced yet</span>
                      ) : (
                        money(cr.priceAmount, cr.currency)
                      )}
                    </TableCell>
                    <TableCell mobileLabel="Requested by" detail className="text-muted-foreground">
                      {personName(cr.requestedBy)}
                    </TableCell>
                    <TableCell mobileLabel="Status">
                      <Badge variant={STATUS_VARIANT[cr.status]}>{STATUS_LABEL[cr.status]}</Badge>
                    </TableCell>
                    <TableCell mobileLabel="Invoice" detail>
                      {cr.invoiceId ? (
                        <Link
                          to={`/cpadmin/invoices/${cr.invoiceId}`}
                          className="text-primary hover:underline"
                        >
                          View draft
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell mobileLabel="Actions" className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`/cpadmin/change-requests/${cr._id}`}>
                          <Eye className="size-3.5" />
                          View
                        </Link>
                      </Button>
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
