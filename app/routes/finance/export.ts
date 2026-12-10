import type { Route } from "./+types/export";
import { exportFinance } from "~/lib/finance.server";
import { entryQuery } from "~/lib/finance";
import { requestPageUrl } from "~/lib/request-url";

/**
 * The transactions list as CSV, with the filters it was opened with. A
 * resource route (no component), mounted at /cpadmin/finance/export and
 * /portal/finance/export, outside the layouts. Same pattern as
 * admin/applicants.export.ts.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const url = requestPageUrl(request);
  const res = await exportFinance(request, entryQuery(url.searchParams));
  if (!res.ok) {
    const message =
      res.status === 403 ? "You don't have access to Finance." : "The export didn't work. Try again.";
    return new Response(message, { status: res.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response(res.body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="weblaud-finance-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
