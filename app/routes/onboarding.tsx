import { useState } from "react";
import {
  Link,
  useFetcher,
  useLoaderData,
  type LoaderFunctionArgs,
  type ActionFunctionArgs,
} from "react-router";
import { CheckCircle2, Circle, ChevronRight, SkipForward } from "lucide-react";
import { baseFor, read, send, segment, field } from "~/lib/work.server";
import { AdminPageHeader } from "~/components/admin/page-header";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Progress } from "~/components/ui/progress";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
  AlertDialogCancel,
  AlertDialogAction,
} from "~/components/ui/alert-dialog";

interface Checklist {
  projectId: string;
  name: string;
  organization: string;
  revision: number;
  activated: boolean;
  admin: boolean;
  client: boolean;
  canManage: boolean;
  ready: boolean;
  items: {
    key: string;
    title: string;
    owner: string;
    linked?: string;
    done: boolean;
    skipped: boolean;
    automatic: boolean;
    canEdit: boolean;
    canSkip: boolean;
    reason?: string;
  }[];
}
export const headers = () => ({ "Cache-Control": "private, no-store" });

export async function loader({ request, params }: LoaderFunctionArgs) {
  const id = segment(params.id);
  const checklist = await read<Checklist | null>(request, "/onboarding/projects/" + id);
  const admin = baseFor(request) === "/cpadmin";
  return {
    checklist,
    admin,
    back: (admin ? "/cpadmin/client-projects/" : "/portal/projects/") + id,
  };
}
export async function action({ request, params }: ActionFunctionArgs) {
  const f = await request.formData();
  return send(request, "PATCH", "/onboarding/projects/" + segment(params.id), {
    action: field(f, "intent"),
    step: field(f, "step") || undefined,
    reason: field(f, "reason") || undefined,
    revision: Number(field(f, "revision")),
  });
}
function destinations(c: Checklist, admin: boolean): Record<string, [string, string]> {
  const id = c.projectId,
    base = (admin ? "/cpadmin/client-projects/" : "/portal/projects/") + id;
  const query = "?from=onboarding&organization=" + c.organization + "&project=" + id;
  if (admin)
    return {
      invitation: ["Manage people", "/cpadmin/people"],
      team: ["Edit team", base + "/edit"],
      agreement: ["Prepare agreement", "/cpadmin/contracts/new" + query],
      deposit: ["Draft deposit", "/cpadmin/invoices/new" + query + "&type=deposit"],
      plan: ["Manage tasks", base + "/tasks"],
    };
  return {
    agreement: ["Documents", base + "/billing/contract"],
    deposit: ["Invoices", base + "/billing/invoices"],
    assets: ["Project files", base + "/files"],
    ...(!c.client ? { plan: ["Manage tasks", base + "/work/tasks"] as [string, string] } : {}),
  };
}
type Result = { ok: true } | { ok: false; error: string };
function ChecklistRow({
  item: i,
  c,
  admin,
}: {
  item: Checklist["items"][number];
  c: Checklist;
  admin: boolean;
}) {
  const [skip, setSkip] = useState(false);
  const f = useFetcher<Result>(),
    busy = f.state !== "idle";
  const link =
    i.linked && admin
      ? i.key === "agreement"
        ? ["View agreement", "/cpadmin/contracts/" + i.linked + "?from=onboarding"]
        : ["View invoice", "/cpadmin/invoices/" + i.linked + "?from=onboarding"]
      : destinations(c, admin)[i.key];
  const Icon = i.skipped ? SkipForward : i.done ? CheckCircle2 : Circle;
  return (
    <li className="p-4 sm:px-6 flex gap-3 items-start">
      <Icon
        size={20}
        aria-hidden
        className={`shrink-0 mt-1 ${i.done && !i.skipped ? "text-success-ink" : "text-muted-foreground"}`}
      />
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2">
          <div>
            <h2 className="text-sm font-semibold">{i.title}</h2>
            <p className="text-xs mt-1 text-muted-foreground">
              {i.owner} ·{" "}
              {i.skipped
                ? "Skipped"
                : i.done
                  ? "Complete"
                  : i.canEdit
                    ? "Needs confirmation"
                    : "Pending"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {!i.done && link && (
              <Button asChild size="sm" variant="outline">
                <Link to={link[1]}>
                  {link[0]}
                  <ChevronRight />
                </Link>
              </Button>
            )}
            {!i.done && i.key === "plan" && c.canManage && (
              <Button asChild size="sm" variant="outline">
                <Link
                  to={
                    admin
                      ? `/cpadmin/client-projects/${c.projectId}/edit`
                      : `/portal/projects/${c.projectId}/manage`
                  }
                >
                  Milestones
                </Link>
              </Button>
            )}
            {(i.canEdit || (i.skipped && c.admin && !c.activated && !i.automatic)) && (
              <Button
                size="sm"
                variant={i.done ? "ghost" : "default"}
                disabled={busy}
                onClick={() =>
                  f.submit(
                    {
                      intent: i.done ? "reopen" : "complete",
                      step: i.key,
                      revision: String(c.revision),
                    },
                    { method: "post" },
                  )
                }
              >
                {i.done ? "Reopen" : "Confirm"}
              </Button>
            )}
            {i.canSkip && !i.done && (
              <Button size="sm" variant="ghost" onClick={() => setSkip(!skip)} aria-expanded={skip}>
                {skip ? "Cancel" : "Skip"}
              </Button>
            )}
          </div>
        </div>
        {i.reason && (
          <p className="text-sm mt-2 text-muted-foreground [overflow-wrap:anywhere]">{i.reason}</p>
        )}
        {i.key === "access" && !i.done && (
          <p className="mt-2 text-xs text-muted-foreground">
            Grant access through the provider’s invite settings. Keep passwords out of project files
            and comments.
          </p>
        )}
        {skip && !i.done && (
          <f.Form method="post" className="mt-3 flex gap-2 flex-wrap">
            <input type="hidden" name="intent" value="skip" />
            <input type="hidden" name="revision" value={c.revision} />
            <input type="hidden" name="step" value={i.key} />
            <Input
              aria-label="Reason for skipping"
              className="flex-1 min-w-36"
              name="reason"
              maxLength={500}
              required
              placeholder="Why can this be skipped?"
            />
            <Button disabled={busy} type="submit" variant="outline">
              Save reason
            </Button>
          </f.Form>
        )}
        {f.data && !f.data.ok && (
          <p role="alert" className="mt-2 text-sm text-danger-ink">
            {f.data.error}
          </p>
        )}
      </div>
    </li>
  );
}
export default function Onboarding() {
  const { checklist: c, admin, back } = useLoaderData<typeof loader>();
  const f = useFetcher<Result>();
  if (!c)
    return (
      <AdminPageHeader
        backTo={back}
        title="Onboarding"
        description="This project predates the checklist. Manage its status in project settings."
      />
    );
  const done = c.items.filter((i) => i.done).length;
  return (
    <div className="max-w-4xl mx-auto">
      <AdminPageHeader backTo={back} title="Onboarding" description={c.name} />
      <section className="overflow-hidden bg-card rounded-xl border shadow-surface">
        <div className="border-b p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-semibold">
              {c.activated
                ? "Delivery activated"
                : c.client
                  ? "Your kickoff steps"
                  : "Project readiness"}
            </h2>
            <span className="text-sm text-muted-foreground tabular-nums">
              {done} of {c.items.length}
            </span>
          </div>
          <Progress className="my-3" value={c.items.length ? (done / c.items.length) * 100 : 100} />
          <p className="text-sm text-muted-foreground">
            {c.activated
              ? "Kickoff has been confirmed."
              : done === c.items.length
                ? c.admin
                  ? "Review the checklist, then confirm delivery."
                  : "Your steps are complete. The agency will confirm kickoff."
                : "Signed agreements and paid deposits update automatically."}
          </p>
        </div>
        <ul className="divide-y">
          {c.items.map((i) => (
            <ChecklistRow key={i.key} item={i} c={c} admin={admin} />
          ))}
        </ul>
        {c.admin && !c.activated && (
          <div className="flex flex-wrap gap-4 border-t p-5 items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {c.ready
                ? "All steps accounted for."
                : "Complete every step or record a reason for skipping it."}
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button disabled={!c.ready || f.state !== "idle"}>Activate delivery</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Activate {c.name}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will make the project active and lock its onboarding checklist.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() =>
                      f.submit(
                        { intent: "activate", revision: String(c.revision) },
                        { method: "post" },
                      )
                    }
                  >
                    Confirm activation
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {f.data && !f.data.ok && (
              <p className="text-sm text-danger-ink" role="alert">
                {f.data.error}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
