import { Link } from "react-router";
import type { Route } from "./+types/audit-log.$id";
import { apiFetch } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { AuditLogActorRef, AuditLogEntry, PlatformRole } from "~/lib/types";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";
import { LocalTime } from "~/components/ui/local-time";

export async function loader({ request, params }: Route.LoaderArgs) {
  const entry = await callAdminApi(request, (accessToken) =>
    apiFetch<AuditLogEntry>(`/audit-log/${params.id}`, { accessToken }),
  );
  return { entry };
}

const ROLE_LABEL: Record<PlatformRole, string> = {
  admin: "Admin",
  manager: "Staff",
  employee: "Employee",
  editor: "Editor",
  user: "Client",
};

function actorRef(actor: AuditLogEntry["actor"]) {
  return typeof actor === "object" ? (actor as AuditLogActorRef) : undefined;
}

function actorName(entry: AuditLogEntry) {
  // No actor at all means someone with no account acted — a document signed
  // through an emailed link. The backend names them in actorLabel.
  if (!entry.actor) return entry.actorLabel ?? "External signer";
  const ref = actorRef(entry.actor);
  if (!ref) return String(entry.actor);
  return `${ref.firstName} ${ref.lastName}`.trim() || ref.email;
}

/** Same display transform as the list page — entity.verb is the system's only action grammar. */
function actionLabel(action: string) {
  const [entity, ...verbParts] = action.split(".");
  const verb = verbParts.join(" ").replace(/_/g, " ");
  return `${entity.charAt(0).toUpperCase()}${entity.slice(1)} ${verb}`.trim();
}

export default function AuditLogDetail({ loaderData }: Route.ComponentProps) {
  const { entry } = loaderData;
  const actor = actorRef(entry.actor);

  return (
    <div className="max-w-5xl">
      <AdminPageHeader
        title={actionLabel(entry.action)}
        description={`${entry.entityType} · ${entry.entityId}`}
        backTo="/cpadmin/audit-log"
      />

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
              <CardDescription>The full meta payload recorded with this entry.</CardDescription>
            </CardHeader>
            <CardContent>
              {entry.meta && Object.keys(entry.meta).length > 0 ? (
                <pre className="rounded-xl border border-border bg-card shadow-surface p-4 text-xs font-mono text-ink-secondary overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(entry.meta, null, 2)}
                </pre>
              ) : (
                <p className="text-sm text-muted-foreground">No details recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Actor</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-foreground font-medium">{actorName(entry)}</p>
              {actor && (
                <>
                  <p className="text-muted-foreground">{actor.email}</p>
                  <Badge variant="secondary">{ROLE_LABEL[actor.role] ?? actor.role}</Badge>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Event</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Action</dt>
                  <dd className="text-foreground font-mono text-xs">{entry.action}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Entity type</dt>
                  <dd className="text-foreground">{entry.entityType}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Entity ID</dt>
                  <dd className="text-foreground font-mono text-xs break-all">{entry.entityId}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">IP address</dt>
                  <dd className="text-foreground font-mono text-xs">{entry.ip ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-4 pt-2 border-t border-border">
                  <dt className="text-muted-foreground">When</dt>
                  <dd className="text-foreground">
                    <LocalTime value={entry.at} withTime />
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="mt-6">
        <Link
          to="/cpadmin/audit-log"
          className="text-xs text-muted-foreground hover:text-ink-secondary transition-colors"
        >
          ← Back to audit log
        </Link>
      </p>
    </div>
  );
}
