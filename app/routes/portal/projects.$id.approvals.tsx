import { DownloadLink } from "~/components/portal/download-link";
import { useEffect, useState } from "react";
import { projectPath } from "~/lib/portal-paths";
import { formatDate } from "~/lib/dates";
import { LocalTime } from "~/components/ui/local-time";
import { requirePortalUser } from "~/lib/portal.server";
import type { Task } from "~/lib/types";
import { Link, useFetcher, useOutletContext } from "react-router";
import { toast } from "sonner";
import type { Route } from "./+types/projects.$id.approvals";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callPortalApi } from "~/lib/portal.server";
import type { Approval, ApprovalSubjectType, ProjectFile, UpdateAuthorRef } from "~/lib/types";
import type { ProjectWorkspaceContext } from "./projects.$id";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Badge } from "~/components/ui/badge";
import { EmptyState } from "~/components/admin/empty-state";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { CheckCircle2, Plus, Check, X } from "lucide-react";

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requirePortalUser(request);
  const [approvals, files, tasks] = await Promise.all([
    callPortalApi(request, (accessToken) =>
      apiFetch<Approval[]>(`/portal/projects/${params.id}/approvals`, { accessToken }),
    ),
    callPortalApi(request, (accessToken) =>
      apiFetch<ProjectFile[]>(`/portal/projects/${params.id}/files`, { accessToken }),
    ),
    user.role === "user"
      ? []
      : callPortalApi(request, (accessToken) =>
          apiFetch<Task[]>(`/portal/projects/${params.id}/tasks`, { accessToken }),
        ),
  ]);
  return { approvals, files, tasks };
}

export async function action({ request, params }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));

  try {
    if (intent === "link") {
      const id = String(formData.get("id")),
        task = String(formData.get("task"));
      if (!/^[a-f0-9]{24}$/i.test(id) || !/^[a-f0-9]{24}$/i.test(task))
        return { error: "Choose a task." };
      await callPortalApi(request, (accessToken) =>
        apiFetch(`/portal/approvals/${id}/revision-task/${task}`, {
          method: "POST",
          accessToken,
          body: {},
        }),
      );
      return { ok: true };
    }
    if (intent === "create") {
      await callPortalApi(request, (accessToken) =>
        apiFetch(`/portal/projects/${params.id}/approvals`, {
          method: "POST",
          accessToken,
          body: {
            dueDate: String(formData.get("dueDate") || "") || undefined,
            subjectType: String(formData.get("subjectType") ?? "deliverable"),
            subjectId: String(formData.get("subjectId") ?? "") || undefined,
            title: String(formData.get("title") ?? ""),
            description: String(formData.get("description") ?? ""),
          },
        }),
      );
      return { ok: true };
    }
    if (intent === "approve" || intent === "reject") {
      await callPortalApi(request, (accessToken) =>
        apiFetch(`/portal/approvals/${String(formData.get("id"))}/${intent}`, {
          method: "POST",
          accessToken,
          body: { comment: String(formData.get("comment") ?? "") },
        }),
      );
      return { ok: true };
    }
    return { error: "Unknown action." };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
}

const SUBJECT_LABEL: Record<ApprovalSubjectType, string> = {
  deliverable: "Deliverable",
  milestone: "Milestone",
  change_request: "Change request",
  invoice: "Invoice",
};

const STATUS_LABEL: Record<Exclude<Approval["status"], "pending">, string> = {
  approved: "Approved",
  rejected: "Changes requested",
};

const STATUS_VARIANT: Record<
  Approval["status"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  pending: "outline",
  approved: "default",
  rejected: "destructive",
};

function authorName(ref: UpdateAuthorRef | string | undefined) {
  if (!ref || typeof ref === "string") return "Someone";
  return `${ref.firstName} ${ref.lastName}`;
}

function NewApprovalDialog({ files }: { files: ProjectFile[] }) {
  const fetcher = useFetcher<typeof action>();
  const [open, setOpen] = useState(false);
  const [subjectType, setSubjectType] = useState<ApprovalSubjectType>("deliverable");
  const isSaving = fetcher.state !== "idle";
  // Only files already marked visible to the client make sense to attach —
  // the approval is the mechanism that shows a deliverable to the client at
  // all, so an internal-only file would ask them to sign off on something
  // they can't actually see.
  const clientVisibleFiles = files.filter((f) => f.visibility === "client");

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) setOpen(false);
  }, [fetcher.state, fetcher.data]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="size-3.5" />
          Request approval
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request client approval</DialogTitle>
        </DialogHeader>
        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="intent" value="create" />
          <div className="space-y-2">
            <Label htmlFor="subjectType">Type</Label>
            <Select
              id="subjectType"
              name="subjectType"
              defaultValue="deliverable"
              onChange={(e) => setSubjectType(e.target.value as ApprovalSubjectType)}
            >
              {Object.entries(SUBJECT_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          {subjectType === "deliverable" && (
            <div className="space-y-2">
              <Label htmlFor="subjectId">Client-visible version</Label>
              <Select id="subjectId" name="subjectId" defaultValue="" required>
                <option value="">Select a file version</option>
                {clientVisibleFiles.map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.name} · v{f.version}
                  </option>
                ))}
              </Select>
              {clientVisibleFiles.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No client-visible files yet — upload one from the Files tab first.
                </p>
              )}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input id="title" name="title" required placeholder="Homepage design v2" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dueDate">Review by (optional)</Label>
            <Input id="dueDate" type="date" name="dueDate" />
            <Label htmlFor="description">
              Decision needed and changes since the previous version
            </Label>
            <Textarea id="description" name="description" className="h-20" />
          </div>
          {fetcher.data?.error && (
            <p role="alert" className="text-danger-ink text-sm">
              {fetcher.data.error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Sending..." : "Send to client"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}

function DecisionForm({ id }: { id: string }) {
  const fetcher = useFetcher<typeof action>();
  const isBusy = fetcher.state !== "idle";
  const [comment, setComment] = useState("");

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.error) toast.error(fetcher.data.error);
  }, [fetcher.state, fetcher.data]);

  return (
    <div className="mt-3 pt-3 border-t border-border space-y-2">
      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        aria-label="Review feedback"
        maxLength={1000}
        placeholder="Describe any changes you want"
        className="h-16 text-sm"
      />
      <p className="text-xs text-muted-foreground">Feedback is required to request changes.</p>
      {fetcher.data?.error && (
        <p role="alert" className="text-sm text-danger-ink">
          {fetcher.data.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="approve" />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="comment" value={comment} />
          <Button type="submit" size="sm" disabled={isBusy}>
            <Check className="size-3.5" />
            Approve
          </Button>
        </fetcher.Form>
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="reject" />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="comment" value={comment} />
          <Button type="submit" size="sm" variant="outline" disabled={isBusy || !comment.trim()}>
            <X className="size-3.5" />
            Request changes
          </Button>
        </fetcher.Form>
      </div>
    </div>
  );
}

export default function PortalProjectApprovals({ loaderData }: Route.ComponentProps) {
  const { approvals, files, tasks } = loaderData;
  const { user, isPm, project } = useOutletContext<ProjectWorkspaceContext>();
  const canDecide = user.role === "admin" || user.orgRole === "client_admin";
  const fileById = new Map(files.map((f) => [f._id, f]));

  return (
    <div>
      {isPm && (
        <div className="mb-4 flex justify-end">
          <NewApprovalDialog
            files={files.filter(
              (file) =>
                !files.some((f) => f.supersedes === file._id) &&
                !approvals.some((a) => a.subjectId === file._id && a.fileVersion),
            )}
          />
        </div>
      )}

      {approvals.length === 0 ? (
        <div className="rounded-xl border border-border bg-card shadow-surface">
          <EmptyState
            icon={CheckCircle2}
            title="No approvals requested"
            description="Formal sign-offs on deliverables and milestones show up here, timestamped once decided."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {approvals.map((a) => (
            <div
              id={"record-" + a._id}
              key={a._id}
              className="rounded-xl border border-border bg-card shadow-surface p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 mb-1 [overflow-wrap:anywhere]">
                <p className="font-medium text-foreground">{a.title}</p>
                <Badge variant={STATUS_VARIANT[a.status]}>
                  {a.status === "pending"
                    ? canDecide
                      ? "Awaiting your decision"
                      : "Awaiting client sign-off"
                    : STATUS_LABEL[a.status]}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mb-2">
                {SUBJECT_LABEL[a.subjectType]} · Requested by {authorName(a.requestedBy)}
              </p>
              {a.dueDate && <p className="text-sm mb-2">Review by {formatDate(a.dueDate)}</p>}
              {a.previousReview && (
                <a
                  className="text-sm text-primary underline inline-flex min-h-11 items-center"
                  href={"#record-" + a.previousReview}
                >
                  Previous version and feedback
                </a>
              )}
              {approvals.some((r) => r.previousReview === a._id) && (
                <a
                  href={"#record-" + latestReview(approvals, a._id)}
                  className="ml-2 inline-flex min-h-11 items-center text-sm underline text-primary"
                >
                  Latest review
                </a>
              )}
              {a.description && <p className="text-sm text-ink-secondary">{a.description}</p>}
              {a.subjectType === "deliverable" && a.subjectId && fileById.has(a.subjectId) && (
                <DownloadLink
                  filename={a.fileName || fileById.get(a.subjectId)?.name || "deliverable"}
                  href={`/portal/files/${a.subjectId}/download`}
                  className="inline-block text-xs text-primary hover:underline mt-1"
                >
                  {a.fileName || fileById.get(a.subjectId)?.name} · v
                  {a.fileVersion || fileById.get(a.subjectId)?.version}
                </DownloadLink>
              )}
              {a.decidedAt && (
                <p role="status" className="text-xs text-muted-foreground mt-2">
                  {authorName(a.decidedBy)} · <LocalTime value={a.decidedAt} withTime />
                </p>
              )}
              {a.status !== "pending" && a.comment && (
                <p className="text-xs text-muted-foreground mt-2">
                  {authorName(a.decidedBy)}: "{a.comment}"
                </p>
              )}
              {a.status === "rejected" && isPm && (
                <RevisionTask approval={a} tasks={tasks} project={project._id} />
              )}
              {a.status === "pending" && canDecide && (!a.fileVersion || user.role === "user") && (
                <DecisionForm id={a._id} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function latestReview(rows: Approval[], id: string) {
  const seen = new Set<string>();
  while (!seen.has(id)) {
    seen.add(id);
    const next = rows.find((r) => r.previousReview === id);
    if (!next) break;
    id = next._id;
  }
  return id;
}
function RevisionTask({
  approval,
  tasks,
  project,
}: {
  approval: Approval;
  tasks: Task[];
  project: string;
}) {
  const f = useFetcher<typeof action>();
  const board = projectPath(project, "tasks");
  return (
    <div className="space-y-2 border-t mt-3 pt-3 text-sm">
      {approval.revisionTask ? (
        <Link to={board + "?task=" + approval.revisionTask} className="text-primary underline">
          Open linked revision task
        </Link>
      ) : (
        <>
          <f.Form method="post" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="intent" value="link" />
            <input type="hidden" name="id" value={approval._id} />
            <label className="grid flex-1 gap-1 min-w-0 basis-52">
              Revision task
              <Select name="task" required defaultValue="">
                <option value="">Assigned task with a due date</option>
                {tasks
                  .filter((t) => t.assignee && t.dueDate)
                  .map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.title}
                    </option>
                  ))}
              </Select>
            </label>
            <Button disabled={f.state !== "idle"}>Link task</Button>
          </f.Form>
          {f.data?.error && <p role="alert">{f.data.error}</p>}
          <Link to={board} className="text-primary underline">
            Create a task on the board
          </Link>
        </>
      )}
      <div className="flex gap-4 flex-wrap text-primary">
        <Link to={projectPath(project, "files")}>Upload revision</Link>
        <Link to={projectPath(project, "changes")}>Quote additional scope</Link>
      </div>
    </div>
  );
}
