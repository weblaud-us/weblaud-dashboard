import { Link, useSearchParams, useSubmit, useNavigation } from "react-router";
import type { Route } from "./+types/applicants";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { AdminPagination } from "~/components/admin/pagination";
import {
  APPLICATION_STATUSES,
  type Career,
  type JobApplication,
  type Paginated,
} from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Select } from "~/components/ui/select";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ClipboardList, Download, Eye, FileText } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { LocalTime } from "~/components/ui/local-time";

/** The filters the backend's applicant listing understands. */
function filterQuery(searchParams: URLSearchParams) {
  const params = new URLSearchParams();
  const careerId = searchParams.get("careerId");
  const email = searchParams.get("email");
  if (careerId) params.set("careerId", careerId);
  if (email) params.set("email", email);
  return params;
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { page, limit } = readPageParams(url);

  const query = filterQuery(url.searchParams);
  query.set("page", String(page));
  query.set("limit", String(limit));

  const [result, jobs] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<Paginated<JobApplication>>(
        `/careers/admin/applicants?${query.toString()}`,
        { accessToken },
      ),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<Paginated<Career>>("/careers/admin?page=1&limit=100", {
        accessToken,
      }),
    ),
  ]);

  redirectPastLastPage(url, result.meta);

  return {
    result: {
      ...result,
      // The raw storage URL never reaches the browser: CVs are opened through
      // /cpadmin/applicants/:id/resume (admin-only, real filename and type —
      // see applicants.$id.resume.ts). Only whether one exists is passed on.
      items: result.items.map(({ resumeUrl, ...item }) => ({
        ...item,
        hasResume: !!resumeUrl,
      })),
    },
    jobs: jobs.items,
  };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));

  try {
    await callAdminApi(request, (accessToken) =>
      apiFetch(`/careers/admin/applicants/${id}/status`, {
        method: "PATCH",
        accessToken,
        body: { status },
      }),
    );
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
  return null;
}

export default function AdminApplicants({ loaderData }: Route.ComponentProps) {
  const { result, jobs } = loaderData;
  const [searchParams, setSearchParams] = useSearchParams();
  const submit = useSubmit();
  const navigation = useNavigation();
  const busyId =
    navigation.state !== "idle" && navigation.formData?.get("id")
      ? String(navigation.formData.get("id"))
      : null;

  const careerId = searchParams.get("careerId") ?? "";
  const email = searchParams.get("email") ?? "";

  // Filtering happens on the backend, so changing one resets to page 1.
  function setFilter(key: string, value: string) {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    setSearchParams(params);
  }

  const exportQuery = filterQuery(searchParams).toString();

  return (
    <div>
      <AdminPageHeader
        title="Applicants"
        description="Applications submitted from /career."
        actions={
          <Button asChild variant="outline">
            <a href={`/cpadmin/applicants/export${exportQuery ? `?${exportQuery}` : ""}`}
          >
              <Download className="size-4" />
              Export CSV
            </a>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Select
          aria-label="Filter by job"
          className="w-auto py-2"
          value={careerId}
          onChange={(e) => setFilter("careerId", e.target.value)}
        >
          <option value="">All positions</option>
          {jobs.map((job) => (
            <option key={job._id} value={job._id}>
              {job.title}
            </option>
          ))}
        </Select>
        {/* Applies on Enter or blur rather than per keystroke — each change is
            a server round-trip, not a client-side filter. */}
        <input
          type="search"
          key={email}
          defaultValue={email}
          placeholder="Filter by email, then press Enter"
          onBlur={(e) => setFilter("email", e.target.value.trim())}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setFilter("email", e.currentTarget.value.trim());
            }
          }}
          className="w-full max-w-xs rounded-lg border border-light-black bg-muted py-2 px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none transition-colors"
        />
      </div>

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-x-auto">
        {result.items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No applications yet"
            description="Applications submitted from a job post will show up here."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Applicant</TableHead>
                <TableHead className="text-ink-secondary">Position</TableHead>
                <TableHead className="text-ink-secondary">Applied</TableHead>
                <TableHead className="text-ink-secondary">Resume</TableHead>
                <TableHead className="text-ink-secondary">Status</TableHead>
                <TableHead className="text-ink-secondary text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.items.map((applicant) => (
                <TableRow
                  key={applicant._id}
                  className={
                    "border-border " +
                    (applicant.status === "new" ? "bg-primary/[0.04]" : "")
                  }
                >
                  <TableCell mobileLabel="Applicant">
                    <Link
                      to={`/cpadmin/applicants/${applicant._id}`}
                      className="text-foreground font-medium hover:text-primary-bright transition-colors"
                    >
                      {applicant.name}
                    </Link>
                    <div className="text-muted-foreground">{applicant.email}</div>
                    <div className="text-muted-foreground">{applicant.phone}</div>
                  </TableCell>
                  <TableCell mobileLabel="Position" className="text-muted-foreground">
                    {applicant.careerId?.title ?? "—"}
                  </TableCell>
                  <TableCell mobileLabel="Applied" detail className="text-muted-foreground">
                    <LocalTime value={applicant.createdAt} />
                  </TableCell>
                  <TableCell mobileLabel="Resume" detail>
                    {applicant.hasResume ? (
                      // Plain <a>, not <Link>: a resource route returning a
                      // file, which client-side routing can't render.
                      <div className="flex items-center gap-3">
                        <a
                          href={`/cpadmin/applicants/${applicant._id}/resume`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-primary hover:underline"
                        >
                          <FileText className="size-4" />
                          View
                        </a>
                        <a
                          href={`/cpadmin/applicants/${applicant._id}/resume?download=1`}
                          className="inline-flex items-center gap-1.5 text-ink-secondary hover:text-foreground hover:underline"
                        >
                          <Download className="size-4" />
                          Download
                        </a>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell mobileLabel="Status">
                    <Select
                      aria-label={`Status for ${applicant.name}`}
                      className="py-1.5 capitalize"
                      value={applicant.status}
                      disabled={busyId === applicant._id}
                      onChange={(e) =>
                        submit(
                          { id: applicant._id, status: e.target.value },
                          { method: "post" },
                        )
                      }
                    >
                      {APPLICATION_STATUSES.map((status) => (
                        <option
                          key={status}
                          value={status}
                          className="capitalize"
                        >
                          {status}
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell mobileLabel="Actions" className="text-right">
                    {/* "Details", not "View": the Resume column already owns
                        "View" for opening the CV itself. */}
                    <Button asChild variant="ghost" size="sm">
                      <Link to={`/cpadmin/applicants/${applicant._id}`}>
                        <Eye className="size-3.5" />
                        Details
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <AdminPagination meta={result.meta} noun="applicants" />
    </div>
  );
}
