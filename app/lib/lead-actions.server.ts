import { apiFetch, ApiError } from "./api.server";
import { callAdminApi } from "./session.server";
import { pipelineBodyFromForm } from "./leads";
import { redirect } from "react-router";

/** Backend admin base for a lead source, e.g. "/contact/admin". */
export type LeadApiBase = "/contact/admin" | "/estimates/admin" | "/audits/admin";

/**
 * The pipeline intents shared by the contact and estimate submission pages.
 * Returns undefined for any other intent so the route's own action can
 * handle it.
 */
export async function handleLeadPipelineIntent(
  request: Request,
  formData: FormData,
  apiBase: LeadApiBase,
): Promise<{ ok: true; message?: string } | { error: string } | undefined> {
  const intent = String(formData.get("intent"));
  const id = String(formData.get("id"));

  if (intent === "pipeline") {
    try {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`${apiBase}/${id}/pipeline`, {
          method: "PATCH",
          accessToken,
          body: pipelineBodyFromForm(formData),
        }),
      );
      return { ok: true };
    } catch (err) {
      return toActionError(err);
    }
  }

  if (intent === "convert") {
    return convertToClient(request, formData, apiBase, id);
  }

  return undefined;
}

async function convertToClient(
  request: Request,
  formData: FormData,
  apiBase: LeadApiBase,
  id: string,
) {
  const field = (name: string) => String(formData.get(name) ?? "").trim();
  try {
    const row = await callAdminApi(request, (accessToken) =>
      apiFetch<{ _id: string; organization: string; project: string; completedAt?: string }>(
        "/onboarding/convert",
        {
          method: "POST",
          accessToken,
          body: {
            id,
            source: apiBase.split("/")[1],
            organization: field("organization") || undefined,
            organizationName: field("organizationName"),
            firstName: field("firstName"),
            lastName: field("lastName"),
            email: field("email"),
          },
        },
      ),
    );
    throw redirect(
      row.completedAt
        ? `/cpadmin/client-projects/${row.project}/onboarding`
        : `/cpadmin/client-projects/new?organization=${row.organization}&conversion=${row._id}`,
    );
  } catch (err) {
    return toActionError(err, "Couldn’t finish conversion");
  }
}

function toActionError(err: unknown, prefix?: string): { error: string } {
  // A Response is callAdminApi's redirect to login — let it propagate.
  if (err instanceof Response) throw err;
  const detail = err instanceof ApiError ? err.message : "Something went wrong.";
  return { error: prefix ? `${prefix}: ${detail}` : detail };
}

export async function resumeConversion(request: Request, key: string) {
  if (new URL(request.url).searchParams.get("resume") !== "1") return null;
  return callAdminApi(request, (accessToken) =>
    apiFetch<{ email: string; organizationName: string; organization: string }>(
      "/onboarding/conversions/" + key,
      { accessToken },
    ),
  );
}
