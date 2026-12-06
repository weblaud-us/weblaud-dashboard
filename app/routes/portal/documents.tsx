import { useState } from "react";
import { useSearchParams } from "react-router";
import type { Route } from "./+types/documents";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callPortalApi, requirePortalUser } from "~/lib/portal.server";
import type { Contract, ContractType } from "~/lib/types";
import { DOCUMENT_TYPE_PLURAL } from "~/lib/types";
import {
  awaitsClientSignature,
  byAttentionThenRecency,
  documentTypeLabel,
} from "~/lib/documents";
import { DocumentCard } from "~/components/portal/document-card";
import { DocumentSignForm } from "~/components/portal/document-sign-form";
import { EmptyState } from "~/components/admin/empty-state";
import { FileSignature } from "lucide-react";
import { cn } from "~/lib/utils";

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
            signatureImage:
              String(formData.get("signatureImage") ?? "") || undefined,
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
  const [searchParams, setSearchParams] = useSearchParams();
  const canSign = user.role === "admin" || user.orgRole === "client_admin";

  const filter = searchParams.get("type") as ContractType | null;
  const sorted = [...documents].sort(byAttentionThenRecency);
  const visible = filter ? sorted.filter((d) => d.type === filter) : sorted;
  const awaiting = sorted.filter(awaitsClientSignature).length;

  // Only offer a filter for kinds that actually exist on this account —
  // an empty "NDAs" chip is a dead end, not a feature.
  const presentTypes = Array.from(
    new Set(sorted.map((d) => d.type ?? "contract")),
  );

  function setFilter(type: ContractType | null) {
    const next = new URLSearchParams(searchParams);
    if (type) next.set("type", type);
    else next.delete("type");
    setSearchParams(next, { preventScrollReset: true });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-white">Documents</h1>
        <p className="text-sm text-white/50 mt-1">
          {awaiting > 0
            ? `${awaiting} document${awaiting === 1 ? "" : "s"} waiting for your signature.`
            : "Every contract, quotation, NDA and proposal on your account."}
        </p>
      </div>

      {presentTypes.length > 1 && (
        <div className="flex flex-wrap gap-2">
          <FilterChip active={!filter} onClick={() => setFilter(null)}>
            All
          </FilterChip>
          {presentTypes.map((type) => (
            <FilterChip
              key={type}
              active={filter === type}
              onClick={() => setFilter(type)}
            >
              {DOCUMENT_TYPE_PLURAL[type] ?? "Other"}
            </FilterChip>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="rounded-lg border border-white/10 bg-white/[0.02]">
          <EmptyState
            icon={FileSignature}
            title={filter ? "Nothing of that kind yet" : "No documents yet"}
            description={
              filter
                ? "Try another filter, or choose All."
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
                  <p className="text-xs text-white/40 mt-3">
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

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        active
          ? "border-[#0A84FF]/40 bg-[#0A84FF]/15 text-white"
          : "border-white/10 text-white/55 hover:border-white/20 hover:text-white",
      )}
    >
      {children}
    </button>
  );
}
