import { useState } from "react";
import { Link, useSubmit, useNavigation } from "react-router";
import type { Route } from "./+types/estimate-submissions";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { AdminPagination } from "~/components/admin/pagination";
import { handleLeadPipelineIntent } from "~/lib/lead-actions.server";
import { isLeadStage } from "~/lib/leads";
import { formatCurrency } from "~/lib/utils";
import type { EstimateSubmission, Paginated } from "~/lib/types";
import {
  LeadPipelineActions,
  LeadPipelineSummary,
  LeadSource,
  StageFilter,
} from "~/components/admin/lead-pipeline";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { Calculator, Eye } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { LocalTime } from "~/components/ui/local-time";

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { page, limit } = readPageParams(url);
  const stageParam = url.searchParams.get("stage");
  const stage = isLeadStage(stageParam) ? stageParam : null;
  const result = await callAdminApi(request, (accessToken) =>
    apiFetch<Paginated<EstimateSubmission>>(
      `/estimates/admin?page=${page}&limit=${limit}${stage ? `&stage=${stage}` : ""}`,
      { accessToken },
    ),
  );
  redirectPastLastPage(url, result.meta);
  return { result, stage };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const pipelineResult = await handleLeadPipelineIntent(
    request,
    formData,
    "/estimates/admin",
  );
  if (pipelineResult) return pipelineResult;

  const intent = String(formData.get("intent"));
  const id = String(formData.get("id"));

  try {
    if (intent === "read") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/estimates/admin/${id}/read`, {
          method: "PATCH",
          accessToken,
        }),
      );
    } else if (intent === "delete") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/estimates/admin/${id}`, { method: "DELETE", accessToken }),
      );
    }
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
  return null;
}

export default function AdminEstimateSubmissions({
  loaderData,
}: Route.ComponentProps) {
  const { result, stage } = loaderData;
  const submit = useSubmit();
  const navigation = useNavigation();
  const busyId =
    navigation.state !== "idle" && navigation.formData?.get("id")
      ? String(navigation.formData.get("id"))
      : null;
  const [query, setQuery] = useState("");
  const filtered = result.items.filter((e) => {
    const q = query.toLowerCase();
    return (
      e.name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      (e.company ?? "").toLowerCase().includes(q) ||
      e.selection.projectTypeTitle.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <AdminPageHeader
        title="Estimate Submissions"
        description="Leads from the cost estimator on /calculator, with the scope they selected."
      />

      <StageFilter active={stage} />
      {result.items.length > 0 && (
        <ListSearch
          value={query}
          onChange={setQuery}
          placeholder="Search this page..."
          className="mb-4"
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState
            icon={Calculator}
            title={stage ? "No leads in this stage" : "No estimates yet"}
            description={
              stage
                ? "Pick another stage above, or All stages."
                : "Leads from the cost estimator will show up here."
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">From</TableHead>
                <TableHead className="text-ink-secondary">Contact</TableHead>
                <TableHead className="text-ink-secondary">Scope</TableHead>
                <TableHead className="text-ink-secondary">Estimate</TableHead>
                <TableHead className="text-ink-secondary">Source</TableHead>
                <TableHead className="text-ink-secondary">Received</TableHead>
                <TableHead className="text-ink-secondary">Pipeline</TableHead>
                <TableHead className="text-ink-secondary text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell
                    colSpan={8}
                    className="text-muted-foreground py-8 text-center"
                  >
                    No estimates match "{query}".
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((lead) => (
                <TableRow
                  key={lead._id}
                  className={
                    "border-border " +
                    (lead.status === "new" ? "bg-primary/[0.04]" : "")
                  }
                >
                  <TableCell mobileLabel="From">
                    <Link
                      to={`/cpadmin/estimate-submissions/${lead._id}`}
                      className="text-foreground font-medium hover:text-primary-bright transition-colors"
                    >
                      {lead.name}
                    </Link>
                    {lead.company && (
                      <div className="text-muted-foreground text-xs">{lead.company}</div>
                    )}
                  </TableCell>
                  <TableCell mobileLabel="Contact" detail className="text-muted-foreground">
                    <div>{lead.email}</div>
                    {lead.phone && <div>{lead.phone}</div>}
                  </TableCell>
                  <TableCell mobileLabel="Scope" detail className="text-muted-foreground max-w-xs whitespace-normal">
                    <div className="text-ink-secondary">
                      {lead.selection.projectTypeTitle}
                    </div>
                    <div className="text-xs">
                      {lead.selection.speedLabel}
                      {lead.selection.featureTitles.length > 0 &&
                        ` · ${lead.selection.featureTitles.length} capabilit${
                          lead.selection.featureTitles.length === 1 ? "y" : "ies"
                        }`}
                    </div>
                    {lead.selection.featureTitles.length > 0 && (
                      <div className="text-xs text-muted-foreground mt-1">
                        {lead.selection.featureTitles.join(", ")}
                      </div>
                    )}
                    {lead.notes && (
                      <div className="text-xs text-muted-foreground mt-1 italic">
                        “{lead.notes}”
                      </div>
                    )}
                  </TableCell>
                  <TableCell mobileLabel="Estimate" className="text-muted-foreground whitespace-nowrap">
                    <div className="text-ink-secondary">
                      {formatCurrency(lead.result.costMin)} –{" "}
                      {formatCurrency(lead.result.costMax)}
                    </div>
                    <div className="text-xs">
                      {lead.result.totalWeeks} sprint weeks
                    </div>
                  </TableCell>
                  <TableCell mobileLabel="Source" detail>
                    <LeadSource lead={lead} />
                  </TableCell>
                  <TableCell mobileLabel="Received" className="text-muted-foreground">
                    <div><LocalTime value={lead.createdAt} /></div>
                    <Badge
                      className="mt-1"
                      variant={lead.status === "new" ? "default" : "secondary"}
                    >
                      {lead.status}
                    </Badge>
                  </TableCell>
                  <TableCell mobileLabel="Pipeline" detail>
                    <LeadPipelineSummary lead={lead} />
                  </TableCell>
                  <TableCell mobileLabel="Actions" className="text-right space-x-2 space-y-2">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/cpadmin/estimate-submissions/${lead._id}`}>
                        <Eye className="size-3.5" />
                        View
                      </Link>
                    </Button>
                    <LeadPipelineActions
                      lead={lead}
                      leadId={lead._id}
                      name={lead.name}
                      email={lead.email}
                      company={lead.company}
                    />
                    {lead.status === "new" && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyId === lead._id}
                        onClick={() =>
                          submit(
                            { intent: "read", id: lead._id },
                            { method: "post" },
                          )
                        }
                      >
                        Mark read
                      </Button>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={busyId === lead._id}
                        >
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete estimate?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This permanently removes the estimate from{" "}
                            {lead.name}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              submit(
                                { intent: "delete", id: lead._id },
                                { method: "post" },
                              )
                            }
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <AdminPagination meta={result.meta} noun="estimates" />
    </div>
  );
}
