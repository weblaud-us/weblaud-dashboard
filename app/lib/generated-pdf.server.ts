import { apiFetchRaw, ApiError } from "./api.server";
import { callAdminApi } from "./session.server";
import { callPortalApi } from "./portal.server";
import { baseFor } from "./work.server";
import { downloadResponse } from "./download.server";

export async function generatedPdf(request: Request, path: string) {
  const call = baseFor(request) === "/cpadmin" ? callAdminApi : callPortalApi;
  const pdf = await call(request, async (accessToken) => {
    const response = await apiFetchRaw(path, { accessToken });
    if (response.status === 401) throw new ApiError(401, "Session expired");
    if (!response.ok) throw new Response("Document unavailable", { status: response.status });
    if (response.headers.get("Content-Type")?.split(";")[0] !== "application/pdf")
      throw new Response("Document unavailable", { status: 502 });
    return response;
  });
  return downloadResponse(request, pdf);
}
