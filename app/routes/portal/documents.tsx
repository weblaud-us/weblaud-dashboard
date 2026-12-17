import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch } from "~/lib/attention";
import type { Route } from "./+types/documents";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callPortalApi, requirePortalUser } from "~/lib/portal.server";
import type { Contract } from "~/lib/types";
import { awaitsClientSignature, byAttentionThenRecency, documentTypeLabel } from "~/lib/documents";
import { DocumentCard } from "~/components/portal/document-card";
import { DocumentSignForm } from "~/components/portal/document-sign-form";
import { EmptyState } from "~/components/admin/empty-state";
import { FileSignature } from "lucide-react";

export function meta() {
  return [{ title: "Documents · Weblaud Portal" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requirePortalUser(request);
  const documents = await callPortalApi(request, (accessToken) =>
    apiFetch<Contract[]>("/portal/contracts", { accessToken }),
  );
  return { user, documents };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const id = String(formData.get("id"));
  const intent = formData.get("intent") === "decline" ? "decline" : "sign";

  try {
    if (intent === "decline") {
      await callPortalApi(request, (accessToken) =>
        apiFetch(`/portal/contracts/${id}/decline`, {
          method: "POST",
          accessToken,
          body: {
            name: String(formData.get("name") ?? ""),
            reason: String(formData.get("reason") ?? "") || undefined,
          },
        }),
      );
    } else {
      await callPortalApi(request, (accessToken) =>
        apiFetch(`/portal/contracts/${id}/accept`, {
          method: "POST",
          accessToken,
          body: {
            name: String(formData.get("name") ?? ""),
            signerTitle: String(formData.get("signerTitle") ?? "") || undefined,
            signatureImage: String(formData.get("signatureImage") ?? "") || undefined,
            consent: formData.get("consent") === "true",
          },
        }),
      );
    }
    return { ok: true, intent };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message, intent };
    return { error: "Something went wrong.", intent };
  }
}

export default function PortalDocuments({ loaderData }: Route.ComponentProps) {
  const { user, documents } = loaderData;
  const filters = useAttentionFilter("documents");
  const canSign = user.role === "admin" || user.orgRole === "client_admin";

  const { query, status, type } = filters;
  const sorted = [...documents].sort(byAttentionThenRecency);
  const visible = sorted.filter((d) => {
    const project = typeof d.project === "object" ? d.project : null;
    return (
      (!type || (d.type ?? "contract") === type) &&
      (!status || d.status === status) &&
      matchesSearch(query, d.title, project?.name)
    );
  });
  const awaiting = sorted.filter(awaitsClientSignature).length;

  // Only offer a filter for kinds that actually exist on this account —
  // an empty "NDAs" chip is a dead end, not a feature.
  const presentTypes = Array.from(new Set(sorted.map((d) => d.type ?? "contract")));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Documents</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {awaiting > 0
            ? `${awaiting} document${awaiting === 1 ? "" : "s"} waiting for your signature.`
            : "Every contract, quotation, NDA and proposal on your account."}
        </p>
      </div>

      {documents.length > 0 && (documents.length > 1 || status || type || query) && (
        <RecordFilters
          filters={filters}
          placeholder="Search title or project"
          shown={visible.length}
          total={documents.length}
          types={presentTypes}
          available={new Set(documents.map((d) => d.status))}
        />
      )}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-border bg-card shadow-surface">
          <EmptyState
            icon={FileSignature}
            title={documents.length ? "No matching documents" : "No documents yet"}
            description={
              documents.length
                ? "Try another search or clear the filters."
                : "Contracts, quotations, NDAs and proposals appear here as WebLaud sends them."
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((doc) => (
            <DocumentCard key={doc._id} document={doc}>
              {awaitsClientSignature(doc) &&
                (canSign ? (
                  <DocumentSignForm
                    documentId={doc._id}
                    documentLabel={documentTypeLabel(doc.type).toLowerCase()}
                    idPrefix={doc._id}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground mt-3">
                    Waiting on your organization&apos;s admin to sign this.
                  </p>
                ))}
            </DocumentCard>
          ))}
        </div>
      )}
    </div>
  );
}
