import { context, read } from "~/lib/work.server";
import { mayUseCompany } from "~/lib/work";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  Outlet,
  redirect,
  useFetcher,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import type { Route } from "./+types/layout";
import {
  portalHomeEnabled,
  destroyPortalSession,
  requirePortalUser,
  callPortalApi,
} from "~/lib/portal.server";
import { apiFetch } from "~/lib/api.server";
import { loadPortalChrome, type PortalChrome } from "~/lib/portal-chrome.server";
import type { PortalNotification } from "~/lib/types";
import { DashboardShell } from "~/components/dashboard/shell";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Bell } from "lucide-react";
import { cn } from "~/lib/utils";
import { forgetPushOnThisDevice } from "~/lib/push.client";
import { PushPromptBanner } from "~/components/portal/push-notifications";

// The portal is installable as its own app (PWA) — only from portal pages,
// so the marketing site never offers to "install" the client portal.
export const links: Route.LinksFunction = () => [
  { rel: "manifest", href: "/manifest.webmanifest" },
];

export async function loader({ request }: Route.LoaderArgs) {
  // In parallel: the user lookup used to finish before the bell and badge
  // calls even started.
  const [user, chrome] = await Promise.all([requirePortalUser(request), loadPortalChrome(request)]);
  const newHome = portalHomeEnabled(user);
  const work =
    user.role === "user"
      ? null
      : await context(request).catch((error) => {
          if (error instanceof Response || !newHome) throw error;
          return null;
        });
  const pending = mayUseCompany(user)
    ? await read<{ count: number }>(request, "/timesheets/team/pending").catch(() => null)
    : null;
  return { user, ...chrome, work, pending, newHome };
}

/**
 * The bell and badges cost the 100-row notification list plus the attention
 * summary, and this is the layout loader, so by default they re-ran on every
 * move between portal pages and project tabs. Now they refresh on a fresh
 * load and after a mutation (approving, commenting, marking read) — the
 * same rule as the admin layout — and the polling below keeps the bell
 * current in between.
 */
export function shouldRevalidate({
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (formMethod && formMethod !== "GET") return defaultShouldRevalidate;
  return false;
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));

  if (intent === "logout") {
    const cookie = await destroyPortalSession(request);
    throw redirect("/portal/login", { headers: { "Set-Cookie": cookie } });
  }

  if (intent === "mark-read") {
    const id = String(formData.get("id"));
    await callPortalApi(request, (accessToken) =>
      apiFetch(`/portal/notifications/${id}/read`, { method: "PATCH", accessToken }),
    );
    return { ok: true };
  }

  if (intent === "mark-all-read") {
    await callPortalApi(request, (accessToken) =>
      apiFetch("/portal/notifications/read-all", { method: "PATCH", accessToken }),
    );
    return { ok: true };
  }

  return { error: "Unknown action." };
}

/** "Client · Acme Inc" or "Project Manager" — shown under the user's name in the header. */
function roleLabel(user: Route.ComponentProps["loaderData"]["user"]) {
  if (user.role === "employee") return "Team member";
  if (user.role === "admin") return "Agency admin";
  if (user.role === "manager") return "Agency staff";
  const org = typeof user.organization === "object" ? user.organization?.name : undefined;
  return org ? `Client · ${org}` : "Client";
}

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function NotificationsBell({ notifications }: { notifications: PortalNotification[] }) {
  const unreadCount = notifications.filter((n) => !n.read).length;
  const markAllFetcher = useFetcher();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="dash-icon relative" aria-label={`Notifications, ${unreadCount} unread`}>
          <Bell className="size-4.5" />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-primary-solid text-[10px] font-semibold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-1rem)]">
        <div className="flex items-center justify-between px-2 py-1.5">
          <span className="text-xs font-medium text-ink-secondary">Notifications</span>
          {unreadCount > 0 && (
            <markAllFetcher.Form method="post">
              <input type="hidden" name="intent" value="mark-all-read" />
              <button type="submit" className="text-xs text-primary hover:underline">
                Mark all read
              </button>
            </markAllFetcher.Form>
          )}
        </div>
        <DropdownMenuSeparator />
        {notifications.length === 0 ? (
          <p className="px-2 py-4 text-xs text-muted-foreground text-center">
            You're all caught up.
          </p>
        ) : (
          <div className="max-h-[min(20rem,60dvh)] overflow-y-auto">
            {notifications.slice(0, 15).map((n) => (
              <NotificationRow key={n._id} notification={n} />
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NotificationRow({ notification }: { notification: PortalNotification }) {
  const fetcher = useFetcher();

  const content = (
    <div
      className={cn(
        "px-3 py-2.5 text-sm transition-colors",
        notification.read ? "text-muted-foreground" : "text-foreground bg-card shadow-surface",
      )}
    >
      <p className="font-medium leading-snug">{notification.title}</p>
      {notification.body && (
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{notification.body}</p>
      )}
      <p className="text-xs text-muted-foreground mt-1">{timeAgo(notification.createdAt)}</p>
    </div>
  );

  const markRead = () => {
    if (!notification.read) {
      fetcher.submit({ intent: "mark-read", id: notification._id }, { method: "post" });
    }
  };

  if (notification.link) {
    return (
      <Link to={notification.link} onClick={markRead} className="block hover:bg-muted">
        {content}
      </Link>
    );
  }

  return (
    <button onClick={markRead} className="block w-full text-left hover:bg-muted">
      {content}
    </button>
  );
}

const POLL_MS = 30_000;

/**
 * Keeps the bell and badges current while the user stays on one page (the
 * layout loader no longer re-runs on navigation; see shouldRevalidate).
 * Polls the cheap /count endpoint, only while the tab is visible, plus once
 * on returning to it. When the number changed it fetches just the chrome
 * (/portal/notifications/chrome), not every loader on the page.
 *
 * Returns the freshest chrome: polled data until the layout loader runs
 * again (after a mutation), which then wins.
 */
function usePolledChrome(loaderChrome: PortalChrome): PortalChrome {
  const countFetcher = useFetcher<{ unread: number }>();
  const chromeFetcher = useFetcher<PortalChrome>();
  const [polled, setPolled] = useState<PortalChrome | null>(null);
  const chrome = polled ?? loaderChrome;
  const knownUnread = useRef(0);
  knownUnread.current = chrome.notifications.filter((n) => !n.read).length;

  // Fresh loader data (a mutation revalidated the layout) supersedes a poll.
  // Keyed on identity, so the caller must pass loaderData itself.
  useEffect(() => setPolled(null), [loaderChrome]);

  useEffect(() => {
    if (chromeFetcher.data) setPolled(chromeFetcher.data);
  }, [chromeFetcher.data]);

  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === "visible") {
        countFetcher.load("/portal/notifications/count");
      }
    };
    const interval = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
    };
    // The fetchers are stable across renders per React Router's contract;
    // intentionally omitted so the interval isn't restarted on every load().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (countFetcher.data && countFetcher.data.unread !== knownUnread.current) {
      chromeFetcher.load("/portal/notifications/chrome");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countFetcher.data]);

  return chrome;
}

export default function PortalLayout({ loaderData }: Route.ComponentProps) {
  const { user, work, pending } = loaderData;
  const { notifications, reviewQueueCount, attentionTotal, documentsAwaitingCount } =
    usePolledChrome(loaderData);
  return (
    <DashboardShell
      area="portal"
      user={user}
      role={roleLabel(user)}
      work={work}
      newHome={loaderData.newHome}
      counts={{
        [loaderData.newHome ? "/portal/projects" : "/portal"]:
          user.role === "user" && user.orgRole !== "client_admin" ? undefined : attentionTotal,
        "/portal/documents":
          user.role === "user" && user.orgRole !== "client_admin"
            ? undefined
            : documentsAwaitingCount,
        "/portal/review-queue": reviewQueueCount,
        "/portal/team-hours": pending?.count,
      }}
      notifications={<NotificationsBell notifications={notifications} />}
      onLogout={() => void forgetPushOnThisDevice()}
    >
      <PushPromptBanner />
      <Outlet />
    </DashboardShell>
  );
}
