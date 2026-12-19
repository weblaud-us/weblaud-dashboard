import { TodayPreview } from "~/components/dashboard/today";
import { LatestReport } from "~/components/finance/latest-report";
import { homeReports } from "~/lib/finance-reports.server";
import type { PublishedReport } from "~/lib/finance-reports";
import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch, projectStatuses as STATUS_LABEL } from "~/lib/attention";
import { Link, redirect } from "react-router";
import type { Route } from "./+types/dashboard";
import { apiFetch } from "~/lib/api.server";
import { requestPageUrl } from "~/lib/request-url";
import { SourceWarning } from "~/components/portal/home-ui";
import { loadClientHome, optionalHomeSource } from "~/lib/portal-home.server";
import { ClientHome } from "~/components/portal/client-home";
import { portalHomeEnabled, callPortalApi, requirePortalUser } from "~/lib/portal.server";
import type { ClientProject, Organization, PortalUser } from "~/lib/types";
import { EmptyState } from "~/components/admin/empty-state";
import { Badge } from "~/components/ui/badge";
import { Progress } from "~/components/ui/progress";

import { AdminPageHeader } from "~/components/admin/page-header";
import { Button } from "~/components/ui/button";
import { FolderKanban, ArrowRight, Users, ClipboardCheck } from "lucide-react";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requirePortalUser(request);
  const url = requestPageUrl(request);
  const home =
    user.role === "user" &&
    portalHomeEnabled(user) &&
    url.pathname.replace(/\/$/, "") === "/portal";
  if (home && url.searchParams.has("status")) throw redirect("/portal/projects" + url.search);
  const [projects, reports] = await Promise.all([
    home
      ? optionalHomeSource<ClientProject[]>(request, "/portal/projects")
      : callPortalApi(request, (accessToken) =>
          apiFetch<ClientProject[]>("/portal/projects", { accessToken }),
        ),
    homeReports(request, user),
  ]);
  if (!projects) return { kind: "unavailable" as const, homeAlerts: null };
  if (home) {
    const overview = await loadClientHome(request, projects, url.searchParams.get("project") || "");
    return {
      kind: "home" as const,
      firstName: user.firstName,
      overview,
      homeAlerts: overview.page?.globalAlerts ?? overview.page?.alerts ?? null,
    };
  }
  return { kind: "projects" as const, user, projects, reports };
}

const STATUS_VARIANT: Record<
  ClientProject["status"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  planning: "secondary",
  active: "default",
  on_hold: "outline",
  completed: "secondary",
  cancelled: "destructive",
};

export default function PortalDashboard({ loaderData }: Route.ComponentProps) {
  if (loaderData.kind === "unavailable")
    return (
      <div className="grid gap-4">
        <h1 className="text-2xl font-semibold">Project overview unavailable</h1>
        <SourceWarning missing={["projects"]} />
        <Link
          to="/portal/today"
          className="inline-flex items-center min-h-11 text-primary font-semibold"
        >
          View Today
        </Link>
      </div>
    );
  return loaderData.kind === "home" ? (
    <ClientHome data={loaderData.overview} firstName={loaderData.firstName} />
  ) : (
    <ProjectList user={loaderData.user} projects={loaderData.projects} reports={loaderData.reports} />
  );
}

function ProjectList({ user, projects, reports }: {
  user: PortalUser; projects: ClientProject[]; reports: PublishedReport[] | null | undefined;
}) {
  const isStaff = user.role === "admin" || user.role === "manager";

  const filters = useAttentionFilter("projects");
  const visible = projects.filter((project) => {
    if (filters.status && project.status !== filters.status) return false;
    const org = typeof project.organization === "object" ? project.organization : null;
    const pm = typeof project.projectManager === "object" ? project.projectManager : null;
    return matchesSearch(
      filters.query,
      project.name,
      isStaff ? org?.name : pm && `${pm.firstName} ${pm.lastName}`,
    );
  });
  const active = projects.filter((project) => project.status === "active").length;
  return (
    <div>
      <AdminPageHeader
        title={isStaff ? "Assigned projects" : "Your projects"}
        description={
          isStaff
            ? "Review team updates and track delivery across your projects."
            : "Review requests and follow the progress of your projects."
        }
        actions={
          isStaff ? (
            <Button asChild>
              <Link to="/portal/review-queue">
                <ClipboardCheck />
                Review queue
              </Link>
            </Button>
          ) : undefined
        }
      />
      {reports !== undefined && (
        <div className="mb-6">
          <LatestReport items={reports} base="/portal/finance" />
        </div>
      )}
      <div className="mb-6">
        <TodayPreview />
      </div>
      {projects.length > 0 && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold">
            All projects{" "}
            <span className="text-muted-foreground font-normal">({projects.length})</span>
          </h2>
          <span className="text-sm text-muted-foreground">{active} active</span>
        </div>
      )}

      {projects.length > 0 && (projects.length > 3 || filters.status || filters.query) && (
        <RecordFilters
          filters={filters}
          placeholder={isStaff ? "Search project or client" : "Search project or manager"}
          shown={visible.length}
          total={projects.length}
          available={new Set(projects.map((p) => p.status))}
        />
      )}
      {projects.length === 0 ? (
        <div className="rounded-xl border border-border bg-card shadow-surface">
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description={
              isStaff
                ? "You haven't been assigned to a project yet."
                : "Your project manager will set this up shortly — check back soon."
            }
          />
        </div>
      ) : visible.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          No projects match these filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 @[620px]:grid-cols-2 @[990px]:grid-cols-3 gap-5">
          {visible.map((project) => {
            const org = project.organization as Organization;
            const pm = typeof project.projectManager === "object" ? project.projectManager : null;
            return (
              <Link
                key={project._id}
                to={`/portal/projects/${project._id}`}
                className="group min-w-0 flex flex-col gap-5 rounded-xl border bg-card p-5 shadow-surface hover:border-primary/50 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-36 [overflow-wrap:anywhere]">
                    <p className="font-semibold tracking-tight text-foreground">{project.name}</p>
                    {isStaff && org?.name && (
                      <p className="text-sm text-muted-foreground mt-1">{org.name}</p>
                    )}
                    {!isStaff && pm && (
                      <p className="text-sm text-muted-foreground mt-1">
                        Project manager · {pm.firstName} {pm.lastName}
                      </p>
                    )}
                  </div>
                  <Badge variant={STATUS_VARIANT[project.status]} className="shrink-0">
                    {STATUS_LABEL[project.status]}
                  </Badge>
                </div>

                <div className="mt-auto">
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
                    <span>Progress</span>
                    <span>{project.progress}%</span>
                  </div>
                  <Progress aria-label={`${project.name} progress`} value={project.progress} />
                </div>

                <div className="flex items-center justify-between text-sm text-muted-foreground border-t pt-4">
                  <span className="inline-flex items-center gap-2">
                    <Users size={16} />
                    {project.team.length} team member{project.team.length === 1 ? "" : "s"}
                  </span>
                  <ArrowRight className="size-4 text-primary group-hover:translate-x-0.5 transition-all" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
