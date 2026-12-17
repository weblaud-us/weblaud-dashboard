import { DownloadLink } from "~/components/portal/download-link";
import { randomBytes } from "node:crypto";
import { Link } from "react-router";
import type { Route } from "./+types/delivery";
import { baseFor, read, send, segment, field, workspace } from "~/lib/work.server";
import { requirePortalUser } from "~/lib/portal.server";
import type { ClientProject, ProjectStaffRef, Approval } from "~/lib/types";
import { LocalTime } from "~/components/ui/local-time";
import { OperationForm, control, Panel } from "~/components/portal/operation-form";
import { projectPath } from "~/lib/portal-paths";

type Delivery = {
  admin: boolean;
  manage: boolean;
  clientAdmin: boolean;
  canReport: boolean;
  approved: Approval[];
  pack: null | {
    files: { id: string; name: string; version: number }[];
    documentation: string;
    contact: string;
    instructions: string;
    publishedAt: string;
    signoff?: { name: string; at: string; exception?: string };
  };
  quotes: { _id: string; title: string; status: string }[];
  tickets: {
    _id: string;
    revision: number;
    canReply: boolean;
    title: string;
    status: string;
    assignee?: string;
    quote?: string;
    updatedAt: string;
    messages: { text: string; at: string; name: string; client: boolean }[];
  }[];
};
const states: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting for client",
  resolved: "Resolved",
};
async function guard(request: Request) {
  if (baseFor(request) === "/cpadmin") await workspace(request);
  else await requirePortalUser(request);
}
export async function loader({ request, params }: Route.LoaderArgs) {
  await guard(request);
  const path = "/portal/projects/" + segment(params.id);
  const data = await read<Delivery>(request, path + "/delivery");
  const p = data.manage ? await read<ClientProject>(request, path) : null;
  const team = p
    ? [p.projectManager, ...p.team].filter(
        (v): v is ProjectStaffRef => !!v && typeof v === "object",
      )
    : [];
  return {
    ...data,
    team: team.filter((v, i) => team.findIndex((t) => t._id === v._id) === i),
    requestId: randomBytes(12).toString("hex"),
    staff: baseFor(request) === "/cpadmin",
  };
}
export async function action({ request, params }: Route.ActionArgs) {
  await guard(request);
  const form = await request.formData(),
    intent = field(form, "intent");
  if (!["publish", "acknowledge", "support"].includes(intent))
    throw new Response("Invalid action", { status: 400 });
  form.delete("intent");
  const body = {
    ...Object.fromEntries(form),
    ...(intent === "publish" ? { files: form.getAll("files") } : {}),
  };
  return send(
    request,
    "POST",
    "/portal/projects/" + segment(params.id) + "/delivery/" + intent,
    body,
  );
}
export default function DeliveryPage({ loaderData: d, params }: Route.ComponentProps) {
  const pack = d.pack;
  return (
    <div className="grid gap-5 min-w-0">
      {d.staff && (
        <Link to="/cpadmin/support" className="text-primary text-sm">
          Back to support queue
        </Link>
      )}
      <Panel title="Project handover">
        {pack ? (
          <>
            <p className="text-sm text-muted-foreground">
              Published <LocalTime value={pack.publishedAt} />
            </p>
            <div className="grid gap-2">
              {pack.files.map((file) => (
                <DownloadLink
                  filename={file.name}
                  className="rounded-xl border px-4 py-3 text-sm font-medium text-primary hover:bg-accent"
                  key={file.id}
                  href={(d.staff ? "/cpadmin" : "/portal") + "/files/" + file.id + "/download"}
                >
                  {file.name} · v{file.version} · Download
                </DownloadLink>
              ))}
            </div>
            <dl className="grid gap-3 text-sm">
              {[
                ["Final documentation", pack.documentation],
                ["Access transfer", pack.instructions],
                ["Support contact", pack.contact],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-semibold">{k}</dt>
                  <dd className="whitespace-pre-wrap mt-1">{v}</dd>
                </div>
              ))}
            </dl>
            {pack.signoff ? (
              <p className="rounded-lg bg-muted p-3 text-sm" role="status">
                Sign-off recorded by {pack.signoff.name} ·{" "}
                <LocalTime value={pack.signoff.at} withTime />
                {pack.signoff.exception && " · " + pack.signoff.exception}
              </p>
            ) : d.clientAdmin || d.admin ? (
              <OperationForm
                intent="acknowledge"
                submit={d.admin ? "Record exception" : "Acknowledge receipt"}
              >
                {d.admin ? (
                  <label>
                    Reason for bypassing client sign-off
                    <textarea name="exception" required maxLength={500} className={control} />
                  </label>
                ) : (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input type="checkbox" className="size-4 shrink-0 accent-primary" required />I
                    received the files and transfer instructions.
                  </label>
                )}
              </OperationForm>
            ) : (
              <p>Waiting for client acknowledgment.</p>
            )}
          </>
        ) : d.manage ? (
          <>
            {d.approved.length ? (
              <OperationForm intent="publish" submit="Publish handover">
                <fieldset>
                  <legend>Select approved versions</legend>
                  {d.approved.map((a) => (
                    <label key={a._id} className="flex min-h-11 items-center gap-2">
                      <input type="checkbox" name="files" value={a.subjectId} />
                      {a.fileName} · v{a.fileVersion}
                    </label>
                  ))}
                </fieldset>
                <label>
                  Final documentation
                  <textarea name="documentation" required maxLength={4000} className={control} />
                </label>
                <label>
                  Secure access-transfer instructions
                  <textarea name="instructions" required maxLength={4000} className={control} />
                </label>
                <label>
                  Support contact
                  <input name="contact" required maxLength={200} className={control} />
                </label>
                <p className="text-muted-foreground">
                  Transfer credentials separately using a secure vault. Published packages are
                  preserved.
                </p>
                <label className="flex min-h-11 cursor-pointer items-center gap-2">
                  <input required type="checkbox" className="size-4 shrink-0 accent-primary" />I
                  checked that the package contains no passwords or secrets.
                </label>
              </OperationForm>
            ) : (
              <p>Request approval for the final files before publishing a handover.</p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Approved deliverables and transfer instructions will appear here after publication.
          </p>
        )}
      </Panel>
      <Panel title="Project support">
        <p className="text-sm text-muted-foreground">
          Your project manager handles these issues. Keep passwords and access tokens out of
          messages.
        </p>
        {d.canReport && (
          <details>
            <summary className="text-primary font-semibold min-h-11 cursor-pointer">
              Report an issue
            </summary>
            <OperationForm
              intent="support"
              submit="Submit issue"
              reset
              values={{ requestId: d.requestId }}
            >
              <label>
                Subject
                <input name="title" className={control} required maxLength={160} />
              </label>
              <label>
                What happened?
                <textarea className={control} name="text" required maxLength={4000} />
              </label>
            </OperationForm>
          </details>
        )}
        {!d.tickets.length && (
          <p className="text-sm text-muted-foreground">No issues have been reported.</p>
        )}
        {d.tickets.map((t) => (
          <article id={"record-" + t._id} key={t._id} className="grid min-w-0 gap-3 border-t pt-4">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-semibold">{t.title}</h3>
              <span className="rounded-md bg-muted text-sm px-2 py-1">{states[t.status]}</span>
            </div>
            {t.messages.map((m, i) => (
              <div className="text-sm border-l-2 pl-3" key={i}>
                <p className="text-xs text-muted-foreground">
                  {m.name} · <LocalTime value={m.at} withTime />
                </p>
                <p className="whitespace-pre-wrap mt-1">{m.text}</p>
              </div>
            ))}
            {t.quote && !d.staff && (
              <Link
                className="text-primary text-sm"
                to={projectPath(params.id, "changes") + "#record-" + t.quote}
              >
                View linked change request
              </Link>
            )}
            {t.canReply && (
              <OperationForm
                intent="support"
                submit={
                  d.manage ? "Send update" : t.status === "resolved" ? "Reopen issue" : "Reply"
                }
                values={{ id: t._id, revision: t.revision }}
                reset
              >
                {d.manage && (
                  <div key={t.revision} className="grid gap-3 @[620px]:grid-cols-2">
                    <label>
                      Assignee
                      <select name="assignee" className={control} defaultValue={t.assignee || ""}>
                        <option value="">Project manager triage</option>
                        {d.team.map((m) => (
                          <option key={m._id} value={m._id}>
                            {m.firstName} {m.lastName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Status
                      <select name="status" className={control} defaultValue={t.status}>
                        {Object.entries(states).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Extra scope
                      <select name="quote" defaultValue={t.quote || ""} className={control}>
                        <option value="">No additional scope</option>
                        {d.quotes.map((q) => (
                          <option key={q._id} value={q._id}>
                            {q.title} · {q.status.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    </label>
                    {!d.staff && (
                      <Link
                        className="self-end text-primary py-3"
                        to={projectPath(params.id, "changes")}
                      >
                        Prepare a priced change request
                      </Link>
                    )}
                  </div>
                )}
                <label>
                  Message visible to the client and team
                  <textarea className={control} name="text" required maxLength={4000} />
                </label>
              </OperationForm>
            )}
          </article>
        ))}
      </Panel>
    </div>
  );
}
