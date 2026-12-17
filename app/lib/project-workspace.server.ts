import { apiFetch } from "./api.server";
import { callAdminApi, requireAdminUser } from "./session.server";
import { callPortalApi } from "./portal.server";
import { baseFor } from "./work.server";
import type { ClientProject } from "./types";

/** Keep actions in the signed-in workspace even when a project screen is shared. */
export const projectApi = (request: Request) =>
  baseFor(request) === "/cpadmin" ? callAdminApi : callPortalApi;
export async function adminProjectContext(request: Request, id: string) {
  if (baseFor(request) !== "/cpadmin") return null;
  const user = await requireAdminUser(request);
  const project = await callAdminApi(request, (accessToken) =>
    apiFetch<ClientProject>(`/client-projects/${id}`, { accessToken }),
  );
  return { user, project, isStaffOnProject: true, isPm: true };
}
