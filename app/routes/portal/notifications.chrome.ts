import type { Route } from "./+types/notifications.chrome";
import { loadPortalChrome } from "~/lib/portal-chrome.server";

/**
 * The bell's notification list and the sidebar badge counts, fetched by
 * PortalLayout's polling only after /portal/notifications/count reports a
 * change. Refreshing just these replaces a full page revalidation, which
 * re-ran the layout, the project workspace and the open tab's loaders.
 */
export async function loader({ request }: Route.LoaderArgs) {
  return loadPortalChrome(request);
}
