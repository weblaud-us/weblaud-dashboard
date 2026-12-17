import type { ReactNode } from "react";
import { Badge } from "~/components/ui/badge";
import { LocalTime } from "~/components/ui/local-time";
import { ExternalLink, Award, FileCheck2, CalendarClock } from "lucide-react";
import type { Contract } from "~/lib/types";
import {
  CLIENT_STATUS_LABEL,
  STATUS_VARIANT,
  documentTypeLabel,
  hasSignedCopy,
} from "~/lib/documents";

/**
 * One client document as the portal shows it: what it is, where it stands,
 * the files you can open, and who has signed so far. The signing form itself
 * is passed in as `children`, so this stays a pure presentation component
 * shared by the documents page and a project's Documents tab.
 */
export function DocumentCard({
  document: doc,
  children,
}: {
  document: Contract;
  children?: ReactNode;
}) {
  const typeLabel = documentTypeLabel(doc.type);
  const projectName =
    doc.project && typeof doc.project === "object" ? doc.project.name : null;

  return (
    <div id={"record-"+doc._id} className="rounded-xl border border-border bg-card shadow-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-52 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{typeLabel}</Badge>
            {doc.isExpired && doc.status === "sent" && (
              <Badge variant="destructive">Expired</Badge>
            )}
          </div>
          <p className="font-medium text-foreground mt-1.5 break-words">
            {doc.title}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Version {doc.version}
            {projectName ? ` · ${projectName}` : ""}
          </p>
        </div>
        <Badge variant={STATUS_VARIANT[doc.status]} className="max-w-full whitespace-normal">
          {CLIENT_STATUS_LABEL[doc.status]}
        </Badge>
      </div>

      {doc.validUntil && doc.status === "sent" && (
        <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <CalendarClock className="size-3.5" />
          {doc.isExpired ? "Expired on " : "Valid until "}
          <LocalTime value={doc.validUntil} />
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {doc.hasDocument && (
          <a
            href={`/portal/contracts/${doc._id}/document`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <ExternalLink className="size-3.5" />
            View {typeLabel.toLowerCase()}
          </a>
        )}
        {hasSignedCopy(doc) && (
          <a
            href={`/portal/contracts/${doc._id}/signed`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <FileCheck2 className="size-3.5" />
            Signed copy
          </a>
        )}
        {doc.status === "accepted" && (
          <a
            href={`/portal/contracts/${doc._id}/certificate`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm text-primary hover:underline"
          >
            <Award className="size-3.5" />
            Certificate of acceptance
          </a>
        )}
      </div>

      {(doc.acceptance || doc.countersignature || doc.decline) && (
        <div className="mt-3 space-y-1 text-xs text-muted-foreground">
          {doc.acceptance && (
            <p>
              Signed by {doc.acceptance.name}
              {doc.acceptance.signerTitle ? `, ${doc.acceptance.signerTitle}` : ""} on{" "}
              <LocalTime value={doc.acceptance.acceptedAt} />
            </p>
          )}
          {doc.countersignature && (
            <p>
              Countersigned for WebLaud by {doc.countersignature.name} on{" "}
              <LocalTime value={doc.countersignature.acceptedAt} />
            </p>
          )}
          {doc.decline && (
            <p>
              Declined by {doc.decline.name} on{" "}
              <LocalTime value={doc.decline.declinedAt} />
              {doc.decline.reason ? ` — ${doc.decline.reason}` : ""}
            </p>
          )}
        </div>
      )}

      {doc.status === "client_signed" && !doc.countersignature && (
        <p className="mt-3 text-xs text-muted-foreground">
          You&apos;ve signed. WebLaud countersigns next — you&apos;ll get the
          fully executed copy by email.
        </p>
      )}

      {children}
    </div>
  );
}
