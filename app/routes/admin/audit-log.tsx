import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/audit-log";
import { apiFetch } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { AuditLogActorRef, AuditLogEntry } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { Eye, History } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { LocalTime } from "~/components/ui/local-time";

export async function loader({ request }: Route.LoaderArgs) {
  const entries = await callAdminApi(request, (accessToken) =>
    apiFetch<AuditLogEntry[]>("/audit-log?limit=200", { accessToken }),
  );
  return { entries };
}

function actorName(entry: AuditLogEntry) {
  const { actor, actorLabel } = entry;
  // No actor at all means someone with no account acted — a document signed
  // through an emailed link. The backend names them in actorLabel.
  if (!actor) return actorLabel ?? "External signer";
  if (typeof actor === "string") return actor;
  const ref = actor as AuditLogActorRef;
  return `${ref.firstName} ${ref.lastName}`.trim() || ref.email;
}

/** "invoice.paid" -> "Invoice paid" — every action verb in this system already follows entity.verb (see AuditLogService's doc comment), so this is a pure display transform, not a lookup table to keep in sync. */
function actionLabel(action: string) {
  const [entity, ...verbParts] = action.split(".");
  const verb = verbParts.join(" ").replace(/_/g, " ");
  return `${entity.charAt(0).toUpperCase()}${entity.slice(1)} ${verb}`.trim();
}

function metaSummary(meta?: Record<string, unknown>) {
  if (!meta || Object.keys(meta).length === 0) return null;
  return Object.entries(meta)
    .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

export default function AdminAuditLog({ loaderData }: Route.ComponentProps) {
  const { entries } = loaderData;
  const [query, setQuery] = useState("");
  const q = query.toLowerCase();
  const filtered = entries.filter(
    (e) =>
      actorName(e).toLowerCase().includes(q) ||
      e.action.toLowerCase().includes(q) ||
      e.entityType.toLowerCase().includes(q) ||
      e.entityId.toLowerCase().includes(q),
  );

  return (
    <div>
      <AdminPageHeader
        title="Audit Log"
        description="Every approval, payment, scope change and invite — who did what, and when."
      />

      {entries.length > 0 && (
        <ListSearch
          value={query}
          onChange={setQuery}
          placeholder="Search by actor, action, or entity..."
          className="mb-4"
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {entries.length === 0 ? (
          <EmptyState
            icon={History}
            title="Nothing recorded yet"
            description="Contract, invoice, approval and people-management actions will show up here as they happen."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-ink-secondary">When</TableHead>
                  <TableHead className="text-ink-secondary">Actor</TableHead>
                  <TableHead className="text-ink-secondary">Action</TableHead>
                  <TableHead className="text-ink-secondary">Entity</TableHead>
                  <TableHead className="text-ink-secondary">Details</TableHead>
                  <TableHead className="text-ink-secondary text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 && (
                  <TableRow className="border-border">
                    <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                      No entries match "{query}".
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((entry) => (
                  <TableRow key={entry._id} className="border-border">
                    <TableCell mobileLabel="When" className="text-muted-foreground whitespace-nowrap">
                      <LocalTime value={entry.at} withTime />
                    </TableCell>
                    <TableCell mobileLabel="Actor" detail className="text-foreground whitespace-nowrap">{actorName(entry)}</TableCell>
                    <TableCell mobileLabel="Action" className="whitespace-nowrap">
                      <Link
                        to={`/cpadmin/audit-log/${entry._id}`}
                        className="text-ink-secondary hover:text-primary-bright transition-colors"
                      >
                        {actionLabel(entry.action)}
                      </Link>
                    </TableCell>
                    <TableCell mobileLabel="Entity" detail className="text-muted-foreground whitespace-nowrap">
                      {entry.entityType} · <span className="text-muted-foreground">{entry.entityId.slice(-8)}</span>
                    </TableCell>
                    <TableCell mobileLabel="Details" detail className="text-muted-foreground text-xs max-w-md">
                      {metaSummary(entry.meta) ?? "—"}
                    </TableCell>
                    <TableCell mobileLabel="Actions" className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`/cpadmin/audit-log/${entry._id}`}>
                          <Eye className="size-3.5" />
                          View
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
