import { useState } from "react";
import { Link, useSubmit, useNavigation } from "react-router";
import type { Route } from "./+types/audit-submissions";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { AdminPagination } from "~/components/admin/pagination";
import { handleLeadPipelineIntent } from "~/lib/lead-actions.server";
import { isLeadStage } from "~/lib/leads";
import { SCORE_BAND_LABEL, scoreBand } from "~/lib/audit";
import type { AuditScores, AuditSubmission, Paginated } from "~/lib/types";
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
import { Eye, Gauge } from "lucide-react";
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
    apiFetch<Paginated<AuditSubmission>>(
      `/audits/admin?page=${page}&limit=${limit}${stage ? `&stage=${stage}` : ""}`,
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
    "/audits/admin",
  );
  if (pipelineResult) return pipelineResult;

  const intent = String(formData.get("intent"));
  const id = String(formData.get("id"));

  try {
    if (intent === "read") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/audits/admin/${id}/read`, { method: "PATCH", accessToken }),
      );
    } else if (intent === "delete") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/audits/admin/${id}`, { method: "DELETE", accessToken }),
      );
    }
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
  return null;
}

const SCORE_CELLS: { key: keyof AuditScores; short: string; label: string }[] = [
  { key: "performance", short: "Perf", label: "Performance" },
  { key: "seo", short: "SEO", label: "SEO" },
  { key: "accessibility", short: "A11y", label: "Accessibility" },
  { key: "bestPractices", short: "BP", label: "Best practices" },
];

const BAND_TEXT = {
  good: "text-success-ink",
  "needs-work": "text-warning-ink",
  poor: "text-danger-ink",
} as const;

/** Four compact scores; colour matches the band, and the tooltip names it. */
function ScoreStrip({ scores }: { scores?: AuditScores }) {
  if (!scores) return <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex gap-2.5 text-xs tabular-nums">
      {SCORE_CELLS.map(({ key, short, label }) => {
        const band = scoreBand(scores[key]);
        return (
          <span
            key={key}
            title={`${label}: ${scores[key]} — ${SCORE_BAND_LABEL[band]}`}
            className="text-muted-foreground"
          >
            {short} <span className={`font-semibold ${BAND_TEXT[band]}`}>{scores[key]}</span>
          </span>
        );
      })}
    </div>
  );
}

export default function AdminAuditSubmissions({ loaderData }: Route.ComponentProps) {
  const { result, stage } = loaderData;
  const submit = useSubmit();
  const navigation = useNavigation();
  const busyId =
    navigation.state !== "idle" && navigation.formData?.get("id")
      ? String(navigation.formData.get("id"))
      : null;
  const [query, setQuery] = useState("");
  const filtered = result.items.filter((a) => {
    const q = query.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      (a.company ?? "").toLowerCase().includes(q) ||
      a.host.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <AdminPageHeader
        title="Website Audits"
        description="Leads from the free audit tool on /audit — people who ran an audit and asked for the full report."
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
            icon={Gauge}
            title={stage ? "No leads in this stage" : "No audit leads yet"}
            description={
              stage
                ? "Pick another stage above, or All stages."
                : "When someone runs an audit on /audit and requests the full report, they'll show up here."
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">From</TableHead>
                <TableHead className="text-ink-secondary">Contact</TableHead>
                <TableHead className="text-ink-secondary">Site</TableHead>
                <TableHead className="text-ink-secondary">Source</TableHead>
                <TableHead className="text-ink-secondary">Received</TableHead>
                <TableHead className="text-ink-secondary">Pipeline</TableHead>
                <TableHead className="text-ink-secondary text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                    No audits match "{query}".
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((lead) => (
                <TableRow
                  key={lead._id}
                  className={"border-border " + (lead.status === "new" ? "bg-primary/[0.04]" : "")}
                >
                  <TableCell mobileLabel="From">
                    <Link
                      to={`/cpadmin/audit-submissions/${lead._id}`}
                      className="text-foreground font-medium hover:text-primary-bright transition-colors"
                    >
                      {lead.name}
                    </Link>
                    {lead.company && <div className="text-muted-foreground text-xs">{lead.company}</div>}
                  </TableCell>
                  <TableCell mobileLabel="Contact" detail className="text-muted-foreground">{lead.email}</TableCell>
                  <TableCell mobileLabel="Site" detail className="text-muted-foreground max-w-xs whitespace-normal">
                    <a
                      href={lead.url}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-ink-secondary hover:text-foreground underline-offset-2 hover:underline break-all"
                    >
                      {lead.host}
                    </a>
                    <div className="text-xs mb-1">
                      {lead.strategy} · {lead.issues.length} issue{lead.issues.length === 1 ? "" : "s"}
                    </div>
                    <ScoreStrip scores={lead.scores} />
                    {lead.issues.length > 0 && (
                      <div className="text-xs text-muted-foreground mt-1 line-clamp-2" title={lead.issues.map((i) => i.title).join("\n")}>
                        Top: {lead.issues.slice(0, 2).map((i) => i.title).join("; ")}
                      </div>
                    )}
                  </TableCell>
                  <TableCell mobileLabel="Source" detail>
                    <LeadSource lead={lead} />
                  </TableCell>
                  <TableCell mobileLabel="Received" className="text-muted-foreground">
                    <div><LocalTime value={lead.claimedAt ?? lead.createdAt} /></div>
                    <Badge className="mt-1" variant={lead.status === "new" ? "default" : "secondary"}>
                      {lead.status}
                    </Badge>
                  </TableCell>
                  <TableCell mobileLabel="Pipeline" detail>
                    <LeadPipelineSummary lead={lead} />
                  </TableCell>
                  <TableCell mobileLabel="Actions" className="text-right space-x-2 space-y-2">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/cpadmin/audit-submissions/${lead._id}`}>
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
                        onClick={() => submit({ intent: "read", id: lead._id }, { method: "post" })}
                      >
                        Mark read
                      </Button>
                    )}
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm" disabled={busyId === lead._id}>
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete audit lead?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This permanently removes {lead.name}'s audit of {lead.host}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => submit({ intent: "delete", id: lead._id }, { method: "post" })}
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

      <AdminPagination meta={result.meta} noun="submissions" />
    </div>
  );
}
