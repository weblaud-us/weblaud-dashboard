import { ApiError, apiFetch } from "./api.server";
import { callAdminApi } from "./session.server";

type UnreadCounts = Record<
  "newSubmissions" | "newEstimates" | "newAudits" | "newApplicants",
  number | null
>;
type ContentCounts = Record<
  "projects" | "insights" | "services" | "team" | "testimonials" | "careers",
  number | null
>;

async function counts<T>(request: Request, path: string): Promise<T | null> {
  try {
    return await callAdminApi(request, (accessToken) =>
      apiFetch<T>(`/dashboard/admin/${path}`, { accessToken }),
    );
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

// Both the admin home and its layout display the same badges.
const unreadByRequest = new WeakMap<Request, Promise<UnreadCounts | null>>();

export function unreadCounts(request: Request) {
  let pending = unreadByRequest.get(request);
  if (!pending) {
    pending = counts<UnreadCounts>(request, "unread");
    unreadByRequest.set(request, pending);
  }
  return pending;
}

export function contentCounts(request: Request) {
  return counts<ContentCounts>(request, "content-counts");
}
