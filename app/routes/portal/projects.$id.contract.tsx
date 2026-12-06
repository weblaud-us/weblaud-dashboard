import { useOutletContext } from "react-router";
import type { Route } from "./+types/projects.$id.contract";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callPortalApi, requirePortalUser } from "~/lib/portal.server";
import type { Contract } from "~/lib/types";
import type { ProjectWorkspaceContext } from "./projects.$id";
import {
  awaitsClientSignature,
  byAttentionThenRecency,
  documentTypeLabel,
} from "~/lib/documents";
import { DocumentCard } from "~/components/portal/document-card";
import { DocumentSignForm } from "~/components/portal/document-sign-form";
import { EmptyState } from "~/components/admin/empty-state";
import { FileSignature } from "lucide-react";

export async function loader({ request, params }: Route.LoaderArgs) {
  await requirePortalUser(request);
  const contracts = await callPortalApi(request, (accessToken) =>
    apiFetch<Contract[]>(`/portal/projects/${params.id}/contracts`, { accessToken }),
  );
  return { contracts };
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

export default function PortalProjectContract({ loaderData }: Route.ComponentProps) {
  const { contracts } = loaderData;
  const { user } = useOutletContext<ProjectWorkspaceContext>();
  const canSign = user.role === "admin" || user.orgRole === "client_admin";
  const documents = [...contracts].sort(byAttentionThenRecency);

  if (documents.length === 0) {
    return (
      <div className="rounded-lg border border-white/10 bg-white/[0.02]">
        <EmptyState
          icon={FileSignature}
          title="No documents on this project yet"
          description="Contracts, quotations and statements of work linked to this project appear here. Account-level documents live under Documents in the sidebar."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {documents.map((doc) => (
        <DocumentCard key={doc._id} document={doc}>
          {awaitsClientSignature(doc) &&
            (canSign ? (
              <DocumentSignForm
                documentId={doc._id}
                documentLabel={documentTypeLabel(doc.type).toLowerCase()}
                idPrefix={doc._id}
              />
            ) : (
              <p className="text-xs text-white/40 mt-3">
                Waiting on your organization&apos;s admin to sign this.
              </p>
            ))}
        </DocumentCard>
      ))}
    </div>
  );
}
