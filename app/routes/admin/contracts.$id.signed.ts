import type { Route } from "./+types/contracts.$id.signed";
import { apiFetchRaw, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";

/**
 * Proxies the signed copy — the original document stamped on every page with
 * a signature certificate appended. See invoices.$id.pdf.ts for why this
 * can't be a direct browser link.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const res = await callAdminApi(request, async (accessToken) => {
    const response = await apiFetchRaw(`/contracts/${params.id}/signed.pdf`, { accessToken });
    if (!response.ok) throw new ApiError(response.status, "Failed to load the signed copy");
    return response;
  });

  return new Response(res.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename=document-${params.id}-signed.pdf`,
      "Cache-Control": "no-store",
    },
  });
}
