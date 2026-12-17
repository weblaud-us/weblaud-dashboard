import type { ShouldRevalidateFunctionArgs } from "react-router";
import { Outlet, redirect } from "react-router";
import type { Route } from "./+types/layout";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi, destroyAdminSession, requireAdminUser } from "~/lib/session.server";
import type { Paginated } from "~/lib/types";
import { context } from "~/lib/work.server";
import { DashboardShell } from "~/components/dashboard/shell";

/**
 * Unread count for a paginated admin list via the backend's ?status= filter.
 * Same pattern as dashboard.tsx — copied here so nav badges don't depend on
 * the dashboard route. An ApiError hides the badge rather than breaking the
 * shell; anything else still bubbles up.
 */
async function unreadCount(request: Request, path: string): Promise<number> {
  try {
    const page = await callAdminApi(request, (accessToken) =>
      apiFetch<Paginated<unknown>>(`${path}?page=1&limit=1&status=new`, { accessToken }),
    );
    return page.meta.total;
  } catch (err) {
    if (err instanceof ApiError) return 0;
    throw err;
  }
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAdminUser(request);
  const work = await context(request);
  const [submissions, estimates, audits, applicants] = await Promise.all([
    unreadCount(request, "/contact/admin"),
    unreadCount(request, "/estimates/admin"),
    unreadCount(request, "/audits/admin"),
    unreadCount(request, "/careers/admin/applicants"),
  ]);
  return {
    user,
    work,
    leadBadges: {
      "/cpadmin/contact-submissions": submissions,
      "/cpadmin/estimate-submissions": estimates,
      "/cpadmin/audit-submissions": audits,
      "/cpadmin/applicants": applicants,
    } as Record<string, number>,
  };
}

/**
 * The badge counts above cost four list queries, and this is a layout loader,
 * so without this it would re-run them on every move between admin pages.
 * Counts only change behind a mutation, so refresh them then (and on a fresh
 * load), not on plain navigation.
 */
export function shouldRevalidate({
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (formMethod && formMethod !== "GET") return defaultShouldRevalidate;
  return false;
}

export async function action({ request }: Route.ActionArgs) {
  const cookie = await destroyAdminSession(request);
  throw redirect("/cpadmin/login", { headers: { "Set-Cookie": cookie } });
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const { user, leadBadges, work } = loaderData;
  return (
    <DashboardShell area="cpadmin" user={user} role="Admin" counts={leadBadges} work={work}>
      <Outlet />
    </DashboardShell>
  );
}
