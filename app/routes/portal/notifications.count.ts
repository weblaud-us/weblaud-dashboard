import type { Route } from "./+types/notifications.count";
import { apiFetch } from "~/lib/api.server";
import { callPortalApi } from "~/lib/portal.server";

/**
 * Cheap poll target for the bell badge (see PortalLayout's polling effect) —
 * a dedicated resource route so polling doesn't have to re-fetch all 100
 * notification rows (and the review-queue count) just to learn the unread
 * count changed.
 */
export async function loader({ request }: Route.LoaderArgs) {
  // No /users/me first: callPortalApi already redirects without a session,
  // and this runs every 30s in every open portal tab.
  return callPortalApi(request, (accessToken) =>
    apiFetch<{ unread: number }>("/portal/notifications/count", { accessToken }),
  );
}
