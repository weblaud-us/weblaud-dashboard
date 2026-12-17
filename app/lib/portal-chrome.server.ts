import { ApiError, apiFetch } from "~/lib/api.server";
import { callPortalApi, requirePortalUser } from "~/lib/portal.server";
import type { PortalAttentionSummary, PortalNotification } from "~/lib/types";

/** What the portal's header and sidebar show: the bell and the badge counts. */
export interface PortalChrome {
  notifications: PortalNotification[];
  /** The review queue is one of the staff groups in the attention summary. */
  reviewQueueCount: number;
  attentionTotal: number;
  /**
   * Documents awaiting the client's signature: contracts, quotations, NDAs
   * and proposals all land in this one group (see
   * PortalDashboardService.buildSummary).
   */
  documentsAwaitingCount: number;
}

/**
 * Loaded by the portal layout, and by the /portal/notifications/chrome
 * resource route, which the layout polls when the unread count changes, so
 * the bell refreshes without re-running every loader on the page.
 */
export async function loadPortalChrome(request: Request): Promise<PortalChrome> {
  const user = await requirePortalUser(request);
  const [notifications, attention] = await Promise.all([
    callPortalApi(request, (accessToken) =>
      apiFetch<PortalNotification[]>("/portal/notifications", { accessToken }),
    ),
    // Badge counts only: a failure here must never take down every portal page.
    user.role === "employee"
      ? null
      : callPortalApi(request, (accessToken) =>
          apiFetch<PortalAttentionSummary>("/portal/dashboard/attention", { accessToken }),
        ).catch((err) => {
          if (err instanceof ApiError) return null;
          throw err;
        }),
  ]);

  return {
    notifications,
    reviewQueueCount: attention?.updatesPendingReview?.count ?? 0,
    attentionTotal: attention?.total ?? 0,
    documentsAwaitingCount: attention?.contractsAwaitingSignature?.count ?? 0,
  };
}
