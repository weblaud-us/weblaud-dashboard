import { downloadResponse } from "~/lib/download.server";
import type { Route } from "./+types/files.$id.download";
import { apiFetchRaw, ApiError } from "~/lib/api.server";
import { callAdminApi, requireAdminUser } from "~/lib/session.server";
import { baseFor, segment } from "~/lib/work.server";
import { callPortalApi } from "~/lib/portal.server";

/** Proxies the backend's authenticated file stream — see invoices.$id.pdf.ts for why this can't be a direct browser link (the browser never holds the access token). */
export async function loader({ request, params }: Route.LoaderArgs) {
  const admin = baseFor(request) === "/cpadmin";
  if (admin) await requireAdminUser(request);
  const res = await (admin ? callAdminApi : callPortalApi)(request, async (accessToken) => {
    const response = await apiFetchRaw(`/portal/files/${segment(params.id)}/download`, {
      accessToken,
    });
    if (!response.ok) throw new ApiError(response.status, "Failed to download file");
    return response;
  });

  return downloadResponse(request, res);
}
