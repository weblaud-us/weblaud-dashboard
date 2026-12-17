import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch, attentionFilters } from "~/lib/attention";
import { Link } from "react-router";
import type { Route } from "./+types/approvals";
import { apiFetch } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { Approval, ChangeRequestProjectRef, Organization, UpdateAuthorRef } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ClipboardCheck, Eye } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

export async function loader({ request }: Route.LoaderArgs) {
  const approvals = await callAdminApi(request, (accessToken) =>
    apiFetch<Approval[]>("/approvals", { accessToken }),
  );
  return { approvals };
}

const STATUS_LABEL = attentionFilters["approvals"];

const STATUS_VARIANT: Record<
  Approval["status"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  pending: "outline",
  approved: "default",
  rejected: "destructive",
};

const SUBJECT_LABEL: Record<Approval["subjectType"], string> = {
  deliverable: "Deliverable",
  milestone: "Milestone",
  change_request: "Change request",
  invoice: "Invoice",
};

function projectRef(project: Approval["project"]) {
  return typeof project === "object" ? (project as ChangeRequestProjectRef) : undefined;
}

function personName(ref: UpdateAuthorRef | string | undefined) {
  if (!ref) return "—";
  if (typeof ref === "string") return ref;
  return `${ref.firstName} ${ref.lastName}`.trim();
}

export default function AdminApprovals({ loaderData }: Route.ComponentProps) {
  const { approvals } = loaderData;
  const filters = useAttentionFilter("approvals");
  const { query, status } = filters;
  const filtered = approvals
    .filter((item) => !status || item.status === status)
    .filter((a) => {
      const project = projectRef(a.project);
      const org = project?.organization;
      const orgName = typeof org === "object" ? (org as Organization)?.name : "";
      return matchesSearch(query, a.title, project?.name, orgName);
    });

  return (
    <div>
      <AdminPageHeader
        title="Approvals"
        description="Track sign-offs across client projects. Only client admins can approve or reject them."
      />

      {approvals.length > 0 && (
        <RecordFilters
          filters={filters}
          placeholder="Title, project or company"
          shown={filtered.length}
          total={approvals.length}
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {approvals.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No approvals yet"
            description="PMs raise these from a project's Manage tab in the portal."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Title</TableHead>
                <TableHead className="text-ink-secondary">Type</TableHead>
                <TableHead className="text-ink-secondary">Project</TableHead>
                <TableHead className="text-ink-secondary">Requested by</TableHead>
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
              {filtered.map((approval) => {
                const project = projectRef(approval.project);
                const org = project?.organization;
                const orgName = typeof org === "object" ? (org as Organization)?.name : undefined;
                return (
                  <TableRow key={approval._id} className="border-border">
                    <TableCell mobileLabel="Title">
                      <Link
                        to={`/cpadmin/approvals/${approval._id}`}
                        className="text-foreground font-medium hover:text-primary-bright transition-colors"
                      >
                        {approval.title}
                      </Link>
                    </TableCell>
                    <TableCell mobileLabel="Type" detail className="text-muted-foreground">
                      {SUBJECT_LABEL[approval.subjectType]}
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
                    <TableCell mobileLabel="Requested by" detail className="text-muted-foreground">
                      {personName(approval.requestedBy)}
                    </TableCell>
                    <TableCell mobileLabel="Status">
                      <Badge variant={STATUS_VARIANT[approval.status]}>
                        {STATUS_LABEL[approval.status]}
                      </Badge>
                    </TableCell>
                    <TableCell mobileLabel="Actions" className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`/cpadmin/approvals/${approval._id}`}>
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
