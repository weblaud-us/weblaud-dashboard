import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch, attentionFilters } from "~/lib/attention";
import { Link, useSubmit, useNavigation } from "react-router";
import type { Route } from "./+types/index";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { ClientProject, Organization, ProjectStaffRef } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Progress } from "~/components/ui/progress";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { Eye, FolderKanban, Plus } from "lucide-react";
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

type ProjectRow = Pick<ClientProject, "_id" | "name" | "status" | "progress"> & {
  organization: Pick<Organization, "_id" | "name"> | null;
  projectManager: Pick<ProjectStaffRef, "_id" | "firstName" | "lastName"> | null;
};

export async function loader({ request }: Route.LoaderArgs) {
  const projects = await callAdminApi(request, (accessToken) =>
    apiFetch<ProjectRow[]>("/client-projects?view=list", { accessToken }),
  );
  return { projects };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const id = String(formData.get("id"));
  try {
    await callAdminApi(request, (accessToken) =>
      apiFetch(`/client-projects/${id}`, { method: "DELETE", accessToken }),
    );
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
  return null;
}

const STATUS_LABEL = attentionFilters["projects"];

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

export default function AdminClientProjectsIndex({ loaderData, actionData }: Route.ComponentProps) {
  const { projects } = loaderData;
  const submit = useSubmit();
  const navigation = useNavigation();
  const deletingId = navigation.formData?.get("id") ? String(navigation.formData.get("id")) : null;
  const filters = useAttentionFilter("projects");
  const { query, status } = filters;
  const filtered = projects.filter((project) => {
    if (status && status !== project.status) return false;
    const { organization: org, projectManager: manager } = project;
    return matchesSearch(
      query,
      project.name,
      org?.name,
      manager && `${manager.firstName} ${manager.lastName}`,
    );
  });

  return (
    <div>
      <AdminPageHeader
        title="Client Projects"
        description="Projects clients see and track in the portal."
        actions={
          <Button asChild>
            <Link to="/cpadmin/client-projects/new">
              <Plus className="size-4" />
              New Project
            </Link>
          </Button>
        }
      />

      {actionData?.error && (
        <p role="alert" className="mb-4 rounded-lg bg-danger-ink/10 p-3 text-sm text-danger-ink">
          {actionData.error}
        </p>
      )}
      {projects.length > 0 && (
        <RecordFilters
          filters={filters}
          placeholder="Project, client or manager"
          shown={filtered.length}
          total={projects.length}
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No client projects yet"
            description="Create a project once you've set up the client's organization."
            action={
              <Button asChild size="sm">
                <Link to="/cpadmin/client-projects/new">
                  <Plus className="size-4" />
                  New Project
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Project</TableHead>
                <TableHead className="text-ink-secondary">Organization</TableHead>
                <TableHead className="text-ink-secondary">PM</TableHead>
                <TableHead className="text-ink-secondary">Progress</TableHead>
                <TableHead className="text-ink-secondary">Status</TableHead>
                <TableHead className="text-ink-secondary text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                    No projects match these filters.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((project) => {
                const { organization: org, projectManager: pm } = project;
                return (
                  <TableRow key={project._id} className="border-border">
                    <TableCell mobileLabel="Project">
                      <Link
                        to={`/cpadmin/client-projects/${project._id}`}
                        className="text-foreground font-medium hover:text-primary-bright transition-colors"
                      >
                        {project.name}
                      </Link>
                    </TableCell>
                    <TableCell mobileLabel="Organization" detail className="text-muted-foreground">
                      {org?.name ?? "—"}
                    </TableCell>
                    <TableCell mobileLabel="PM" detail className="text-muted-foreground">
                      {pm ? `${pm.firstName} ${pm.lastName}` : "—"}
                    </TableCell>
                    <TableCell mobileLabel="Progress" className="w-32">
                      <div className="flex items-center gap-2">
                        <Progress
                          aria-label={`${project.name} progress`}
                          value={project.progress}
                          className="w-16"
                        />
                        <span className="text-xs text-muted-foreground">{project.progress}%</span>
                      </div>
                    </TableCell>
                    <TableCell mobileLabel="Status">
                      <Badge variant={STATUS_VARIANT[project.status]}>
                        {STATUS_LABEL[project.status]}
                      </Badge>
                    </TableCell>
                    <TableCell mobileLabel="Actions" className="text-right space-x-2">
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`/cpadmin/client-projects/${project._id}`}>
                          <Eye className="size-3.5" />
                          View
                        </Link>
                      </Button>
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/cpadmin/client-projects/${project._id}/edit`}>Edit</Link>
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={deletingId === project._id}
                          >
                            {deletingId === project._id ? "Deleting..." : "Delete"}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete project?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This permanently deletes "{project.name}" and removes it from the
                              client's portal. This can't be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              variant="destructive"
                              onClick={() => submit({ id: project._id }, { method: "post" })}
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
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
