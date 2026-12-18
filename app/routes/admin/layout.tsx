import type { ShouldRevalidateFunctionArgs } from "react-router";
import { Outlet, redirect } from "react-router";
import type { Route } from "./+types/layout";
import { unreadCounts } from "~/lib/admin-counts.server";
import { destroyAdminSession, requireAdminUser } from "~/lib/session.server";
import { context } from "~/lib/work.server";
import { DashboardShell } from "~/components/dashboard/shell";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requireAdminUser(request);
  const [work, unread] = await Promise.all([context(request), unreadCounts(request)]);
  return {
    user,
    work,
    leadBadges: {
      "/cpadmin/contact-submissions": unread?.newSubmissions ?? 0,
      "/cpadmin/estimate-submissions": unread?.newEstimates ?? 0,
      "/cpadmin/audit-submissions": unread?.newAudits ?? 0,
      "/cpadmin/applicants": unread?.newApplicants ?? 0,
    } as Record<string, number>,
  };
}

/**
 * Avoid refreshing the layout on every move between admin pages.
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
