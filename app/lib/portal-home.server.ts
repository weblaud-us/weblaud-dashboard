import { redirect } from "react-router";
import type { TodayPage } from "~/components/dashboard/today";
import { read } from "./work.server";
import { projectFocus, homeBilling } from "./portal-home";
import { nextMilestone } from "./portal-progress";
import { projectPath } from "./portal-paths";
import type {
  ClientProject,
  Contract,
  Invoice,
  ProjectActivityItem,
  ProjectUpdateItem,
} from "./types";

// Only use the existing authenticated portal endpoints. Preserve session refresh redirects.
export async function optionalHomeSource<T>(request: Request, path: string) {
  try {
    return await read<T>(request, path);
  } catch (error) {
    if (error instanceof Response || request.signal.aborted) throw error;
    return null;
  }
}

export async function loadClientHome(
  request: Request,
  projects: ClientProject[],
  selected: string,
) {
  const project = projectFocus(projects, selected);
  if (selected && !project) throw redirect("/portal");
  const root = project && projectPath(project._id);
  const query = selected ? "?project=" + encodeURIComponent(selected) : "";
  const [page, activity, updates, invoices, contracts] = await Promise.all([
    optionalHomeSource<TodayPage & { setupProjects?: string[]; globalAlerts?: number }>(
      request,
      "/work/today?area=portal&limit=3&home=1" +
        (selected ? "&project=" + encodeURIComponent(selected) : ""),
    ),
    root ? optionalHomeSource<ProjectActivityItem[]>(request, root + "/activity") : [],
    root ? optionalHomeSource<ProjectUpdateItem[]>(request, root + "/updates") : [],
    optionalHomeSource<Invoice[]>(request, "/portal/invoices"),
    optionalHomeSource<Contract[]>(request, "/portal/contracts"),
  ]);
  const missing = [
    ...(page?.unavailable ?? ["Today"]),
    ...(!activity ? ["Recent work"] : []),
    ...(!updates ? ["Updates"] : []),
    ...(!invoices ? ["Billing"] : []),
    ...(!contracts ? ["Documents"] : []),
  ];
  const pm = project && typeof project.projectManager === "object" ? project.projectManager : null;
  const last = updates?.find((row) => row.status === "published");
  const milestone = nextMilestone(project?.timeline?.milestones ?? []);
  return {
    selected,
    projects: projects.map(({ _id, name }) => ({ id: _id, name })),
    focus: project
      ? {
          id: project._id,
          name: project.name,
          status: project.status,
          progress: project.progress,
          manager: pm && [pm.firstName, pm.lastName].filter(Boolean).join(" "),
          milestone: milestone && { title: milestone.title, due: milestone.dueDate },
          update: last && {
            id: last._id,
            title: last.title,
            at: last.publishedAt ?? last.createdAt,
          },
          onboarding: page?.setupProjects?.includes(project._id) ?? false,
        }
      : null,
    page: page && {
      ...page,
      items: page.items.map((row) => ({
        ...row,
        projectName: row.projectName || projects.find((p) => p._id === row.project)?.name,
      })),
    },
    missing,
    todayLink: "/portal/today" + query,
    recent:
      activity
        ?.filter((row) => ["file_shared", "comment_posted", "update_published"].includes(row.type))
        .slice(0, 4)
        .map((row) => ({
          id: row._id,
          type: row.type,
          at: row.at,
          title: row.title,
          excerpt: row.excerpt,
          href: row.link + "#record-" + row._id,
        })) ?? null,
    billing: homeBilling(invoices, contracts, selected),
  };
}
export type ClientHomeData = Awaited<ReturnType<typeof loadClientHome>>;
