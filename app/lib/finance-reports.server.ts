import { data } from "react-router";
import { readFinance, requireFinanceUser } from "./finance.server";
import { latestPublished, reportPath, type ReportArchive } from "./finance-reports";
import { requestPageUrl } from "./request-url";
import type { PortalUser } from "./types";
import { mayUseCompany } from "./work";

/** Keep the rest of the dashboard usable if the report archive is unavailable. */
export async function homeReports(request: Request, user: PortalUser) {
  if (!user.isActive || !mayUseCompany(user)) return undefined;
  try {
    const { items } = await readFinance<ReportArchive>(request, "/reports?published=1");
    const latest = latestPublished(items);
    return latest ? [latest] : [];
  } catch (error) {
    if (error instanceof Response || request.signal.aborted) throw error;
    if (
      error &&
      typeof error === "object" &&
      "init" in error &&
      (error.init as ResponseInit | null)?.status === 403
    )
      return undefined;
    return null;
  }
}

export async function reportRequest(request: Request, month: string, pdf = false) {
  const { access } = await requireFinanceUser(request);
  const params = requestPageUrl(request).searchParams;
  if (access === "none" || (params.has("draft") && access !== "edit"))
    throw data({ message: "You do not have access to this report." }, { status: 403 });
  const path = reportPath(month, params, pdf);
  if (!path) throw data({ message: "Choose a valid report month and version." }, { status: 400 });
  return { path, canEdit: access === "edit" };
}
