import { downloadResponse } from "~/lib/download.server";
import { apiFetchRaw, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { callPortalApi } from "~/lib/portal.server";
import { workspace, segment } from "~/lib/work.server";
import type { LoaderFunctionArgs } from "react-router";
export async function loader({ request, params }: LoaderFunctionArgs) {
  const { base } = await workspace(request);
  const res = await (base === "/cpadmin" ? callAdminApi : callPortalApi)(
    request,
    async (accessToken) => {
      const response = await apiFetchRaw("/work/services/documents/" + segment(params.id), {
        accessToken,
      });
      if (response.status === 401) throw new ApiError(401, "Session expired");
      if (!response.ok) throw new Response("Document unavailable", { status: response.status });
      return response;
    },
  );
  return downloadResponse(request, res, "employment-document.pdf");
}
