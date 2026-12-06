import type { Route } from "./+types/contracts.$id.signed";
import { apiFetchRaw, ApiError } from "~/lib/api.server";
import { callPortalApi } from "~/lib/portal.server";

/**
 * Proxies the signed copy — the original document with every page stamped
 * and a signature certificate appended. Same shape as the certificate route
 * next to it: the browser only ever talks to this authenticated endpoint,
 * never to storage.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const res = await callPortalApi(request, async (accessToken) => {
    const response = await apiFetchRaw(`/portal/contracts/${params.id}/signed.pdf`, { accessToken });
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
