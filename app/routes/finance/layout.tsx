import { isRouteErrorResponse, NavLink, Outlet, useLocation } from "react-router";
import type { Route } from "./+types/layout";
import { requireFinanceUser } from "~/lib/finance.server";
import { financeBase } from "~/lib/finance";
import { requestPageUrl } from "~/lib/request-url";
import { cn } from "~/lib/utils";
import { AdminPageHeader } from "~/components/admin/page-header";
import { Badge } from "~/components/ui/badge";
import { NoFinanceAccess, type FinanceContext } from "~/components/finance/shared";

/**
 * Finance, under /cpadmin/finance and /portal/finance alike (see routes.ts).
 * The backend decides who sees what; this only shows the right buttons.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const { access } = await requireFinanceUser(request);
  return { access, base: financeBase(requestPageUrl(request).pathname) };
}

export const meta: Route.MetaFunction = () => [{ title: "Finance · Weblaud" }];

export default function FinanceLayout({ loaderData }: Route.ComponentProps) {
  const { access, base } = loaderData;
  if (access === "none") {
    return <NoFinanceAccess isAdminArea={base.startsWith("/cpadmin")} />;
  }

  const context: FinanceContext = { access, canEdit: access === "edit", base };
  return (
    <div className="max-w-6xl">
      <AdminPageHeader
        title="Finance"
        description="The company's money, in BDT with USD beside it."
        actions={access === "view" ? <Badge variant="secondary">View only</Badge> : undefined}
      />
      {/* Like SubNav, but it scrolls sideways on a phone instead of cutting the labels short. */}
      <nav aria-label="Finance" className="-mx-1 mb-6 overflow-x-auto px-1">
        <div className="inline-flex gap-1 rounded-lg border border-white/10 bg-white/[0.03] p-1">
          {[
            { to: base, label: "Overview", end: true },
            { to: `${base}/transactions`, label: "Transactions" },
            { to: `${base}/balances`, label: "Balances" },
            { to: `${base}/history`, label: "History" },
          ].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors",
                  isActive ? "bg-white/10 text-white" : "text-white/50 hover:text-white/80",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <Outlet context={context} />
    </div>
  );
}

/** A page's 403 (access taken away meanwhile) gets the same explanation. */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const { pathname } = useLocation();
  const isAdminArea = pathname.startsWith("/cpadmin");
  const message =
    isRouteErrorResponse(error) && typeof error.data?.message === "string"
      ? (error.data.message as string)
      : undefined;

  if (isRouteErrorResponse(error) && error.status === 403) {
    return <NoFinanceAccess isAdminArea={isAdminArea} message={message} />;
  }
  return (
    <div className="mx-auto max-w-lg rounded-xl border border-white/10 bg-card-bg p-6 text-center">
      <h1 className="text-lg font-semibold text-white">
        {isRouteErrorResponse(error) && error.status === 404 ? "Not found" : "Finance couldn't load"}
      </h1>
      <p className="mt-2 text-sm text-white/55">
        {message ?? "Something went wrong while loading this page. Try again in a moment."}
      </p>
      <a href={financeBase(pathname)} className="mt-4 inline-block text-sm text-primary-bright hover:underline">
        Back to Finance
      </a>
    </div>
  );
}
