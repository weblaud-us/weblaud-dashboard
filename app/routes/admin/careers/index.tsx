import { useState } from "react";
import { Link, useSubmit, useNavigation } from "react-router";
import type { Route } from "./+types/index";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { AdminPagination } from "~/components/admin/pagination";
import type { Career, Paginated } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { Briefcase, Eye, Plus } from "lucide-react";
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

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { page, limit } = readPageParams(url);
  const result = await callAdminApi(request, (accessToken) =>
    apiFetch<Paginated<Career>>(`/careers/admin?page=${page}&limit=${limit}`, {
      accessToken,
    }),
  );
  redirectPastLastPage(url, result.meta);
  return { result };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const id = String(formData.get("id"));
  try {
    await callAdminApi(request, (accessToken) =>
      apiFetch(`/careers/${id}`, { method: "DELETE", accessToken }),
    );
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
  return null;
}

export default function AdminCareersIndex({ loaderData }: Route.ComponentProps) {
  const { result } = loaderData;
  const submit = useSubmit();
  const navigation = useNavigation();
  const deletingId = navigation.formData?.get("id")
    ? String(navigation.formData.get("id"))
    : null;
  const [query, setQuery] = useState("");
  const filtered = result.items.filter((job) =>
    job.title.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="Careers"
        description="Job posts shown on /career."
        actions={
          <Button asChild>
            <Link to="/cpadmin/careers/new">
              <Plus className="size-4" />
              New Job Post
            </Link>
          </Button>
        }
      />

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
            icon={Briefcase}
            title="No job posts yet"
            description="Publish your first opening to show it on /career."
            action={
              <Button asChild size="sm">
                <Link to="/cpadmin/careers/new">
                  <Plus className="size-4" />
                  New Job Post
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Title</TableHead>
                <TableHead className="text-ink-secondary">Department</TableHead>
                <TableHead className="text-ink-secondary">Location</TableHead>
                <TableHead className="text-ink-secondary">Type</TableHead>
                <TableHead className="text-ink-secondary">Openings</TableHead>
                <TableHead className="text-ink-secondary">Status</TableHead>
                <TableHead className="text-ink-secondary text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground py-8 text-center"
                  >
                    No job posts match "{query}".
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((job) => (
                <TableRow key={job._id} className="border-border">
                  <TableCell mobileLabel="Title">
                    <Link
                      to={`/cpadmin/careers/${job._id}`}
                      className="text-foreground font-medium hover:text-primary-bright transition-colors"
                    >
                      {job.title}
                    </Link>
                  </TableCell>
                  <TableCell mobileLabel="Department" detail className="text-muted-foreground">
                    {job.department || "—"}
                  </TableCell>
                  <TableCell mobileLabel="Location" detail className="text-muted-foreground">
                    {job.location || "—"}
                  </TableCell>
                  <TableCell mobileLabel="Type" detail className="text-muted-foreground">
                    {job.jobType || "—"}
                  </TableCell>
                  <TableCell mobileLabel="Openings" detail className="text-muted-foreground">{job.position}</TableCell>
                  <TableCell mobileLabel="Status">
                    <Badge variant={job.isActive ? "default" : "secondary"}>
                      {job.isActive ? "Active" : "Hidden"}
                    </Badge>
                  </TableCell>
                  <TableCell mobileLabel="Actions" className="text-right space-x-2">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/cpadmin/careers/${job._id}`}>
                        <Eye className="size-3.5" />
                        View
                      </Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/cpadmin/careers/${job._id}/edit`}>
                        Edit
                      </Link>
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="destructive"
                          size="sm"
                          disabled={deletingId === job._id}
                        >
                          {deletingId === job._id ? "Deleting..." : "Delete"}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete job post?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This permanently deletes "{job.title}" and every
                            application submitted for it. This can't be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              submit({ id: job._id }, { method: "post" })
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

      <AdminPagination meta={result.meta} noun="jobs" />
    </div>
  );
}
