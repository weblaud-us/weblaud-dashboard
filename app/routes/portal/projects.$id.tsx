import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import type { Route } from "./+types/projects.$id";
import { ApiError, apiFetch, resolveMediaUrl } from "~/lib/api.server";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "~/components/ui/dropdown-menu";
import { portalHomeEnabled, callPortalApi, requirePortalUser } from "~/lib/portal.server";
import type {
  ClientProject,
  Organization,
  PortalUser,
  ProjectAttention,
  ProjectAttentionCounts,
  ProjectStaffRef,
} from "~/lib/types";
import { Badge } from "~/components/ui/badge";
import { Progress } from "~/components/ui/progress";
import {
  LifeBuoy,
  ArrowLeft,
  ChevronDown,
  Clock,
  FolderOpen,
  History,
  LayoutGrid,
  ListTodo,
  MessageCircle,
  MessagesSquare,
  Scale,
  Settings2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { projectPath } from "~/lib/portal-paths";
import { cn } from "~/lib/utils";

/**
 * Passed to every tab via <Outlet context={...}> — see useOutletContext() in
 * projects.$id._index.tsx / .updates.tsx / .requests.tsx / .manage.tsx. The
 * section layouts (work, updates, decisions, billing) forward it unchanged.
 * Explicit interface because a typed Route.ComponentProps["loaderData"]
 * import doesn't cross the Outlet-context boundary automatically.
 */
export interface ProjectWorkspaceContext {
  user: PortalUser;
  project: ClientProject;
  /** This user is the project's PM, or an admin (admins act as PM everywhere — see project-access.util.ts#isProjectManager on the backend). */
  isPm: boolean;
  /** PM, admin, or a team member — anyone who can author updates for this project. */
  isStaffOnProject: boolean;
  /** What's waiting on this user in this project: tab badges and the Overview inbox. Null when it couldn't be loaded. */
  attention: ProjectAttention | null;
}

/** Resolves projectManager/team avatar paths server-side, mirroring admin/team.tsx's loader. */
function withResolvedAvatars(staff: ProjectStaffRef): ProjectStaffRef {
  return staff.avatar ? { ...staff, avatar: resolveMediaUrl(staff.avatar) } : staff;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  // All three in parallel; the user lookup is shared with the layout and the
  // tab's loader (see requirePortalUser).
  const [user, project, attention] = await Promise.all([
    requirePortalUser(request),
    callPortalApi(request, (accessToken) =>
      apiFetch<ClientProject>(`/portal/projects/${params.id}`, { accessToken }),
    ),
    // Badges are a nicety — a failure here must never take the project down.
    callPortalApi(request, (accessToken) =>
      apiFetch<ProjectAttention>(`/portal/projects/${params.id}/attention`, {
        accessToken,
      }),
    ).catch((err) => {
      if (err instanceof ApiError) return null;
      throw err;
    }),
  ]);

  const pmId =
    typeof project.projectManager === "object"
      ? project.projectManager._id
      : project.projectManager;
  const teamIds = (project.team as ProjectStaffRef[]).map((m) =>
    typeof m === "object" ? m._id : m,
  );

  // Computed server-side once here rather than re-derived in every tab: who
  // can manage this project (PM or admin) and who can author updates for it
  // (PM, admin, or a team member) — the API enforces the real rule, this is
  // only for which controls the UI shows.
  const isPm = user.role === "admin" || pmId === user._id;
  const isTeamMember = teamIds.includes(user._id);
  const isStaffOnProject = isPm || isTeamMember;

  return {
    user,
    clientHome: user.role === "user" && portalHomeEnabled(user),
    isPm,
    isStaffOnProject,
    attention,
    project: {
      ...project,
      projectManager:
        typeof project.projectManager === "object"
          ? withResolvedAvatars(project.projectManager)
          : project.projectManager,
      team: (project.team as ProjectStaffRef[]).map((member) =>
        typeof member === "object" ? withResolvedAvatars(member) : member,
      ),
    },
  };
}

/**
 * Switching tabs inside one project used to re-fetch the project and its
 * ~15-query attention inbox every time. They only change behind a mutation,
 * so re-run on those, on a different project, and on a fresh load.
 */
export function shouldRevalidate({
  currentParams,
  nextParams,
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (formMethod && formMethod !== "GET") return defaultShouldRevalidate;
  if (currentParams.id !== nextParams.id) return defaultShouldRevalidate;
  return false;
}

const STATUS_LABEL: Record<ClientProject["status"], string> = {
  planning: "Planning",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

const STATUS_VARIANT: Record<
  ClientProject["status"],
  "default" | "secondary" | "outline" | "destructive"
> = {
  planning: "secondary",
  active: "default",
  on_hold: "outline",
  completed: "secondary",
  cancelled: "destructive",
};

interface ProjectTab {
  /** Top-level path — a tab with sub-pages stays active on all of them. */
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  count: number;
}

const TAB_DEFS: {
  path: string;
  label: string;
  icon: LucideIcon;
  badge?: Exclude<keyof ProjectAttentionCounts, "total">;
  show?: "staff" | "pm";
}[] = [
  { path: "", label: "Overview", icon: LayoutGrid },
  { path: "/work", label: "Work", icon: ListTodo, badge: "work" },
  {
    path: "/updates",
    label: "Updates",
    icon: MessagesSquare,
    badge: "updates",
  },
  { path: "/delivery", label: "Handover & support", icon: LifeBuoy },
  { path: "/messages", label: "Messages", icon: MessagesSquare },
  { path: "/discussion", label: "Discussion", icon: MessageCircle },
  { path: "/activity", label: "Activity", icon: History },
  { path: "/files", label: "Files", icon: FolderOpen, badge: "files" },
  { path: "/decisions", label: "Decisions", icon: Scale, badge: "decisions" },
  { path: "/billing", label: "Billing", icon: Wallet, badge: "billing" },
  { path: "/time", label: "Time", icon: Clock, show: "staff" },
  { path: "/manage", label: "Manage", icon: Settings2, show: "pm" },
];

function projectTabs(
  projectId: string,
  { isPm, isStaffOnProject }: { isPm: boolean; isStaffOnProject: boolean },
  counts: ProjectAttentionCounts | undefined,
): ProjectTab[] {
  const base = projectPath(projectId);
  return TAB_DEFS.filter((t) =>
    t.show === "pm" ? isPm : t.show === "staff" ? isStaffOnProject : true,
  ).map((t) => ({
    to: base + t.path,
    label: t.label,
    icon: t.icon,
    end: t.path === "",
    count: t.badge ? (counts?.[t.badge] ?? 0) : 0,
  }));
}

function ProjectTabs({ tabs, clientHome }: { tabs: ProjectTab[]; clientHome: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const current = tabs.find(
    (tab) => pathname === tab.to || (!tab.end && pathname.startsWith(tab.to + "/")),
  );
  if (clientHome) {
    const primary = ["Overview", "Decisions", "Files", "Updates"];
    const extra = tabs.filter((tab) => !primary.includes(tab.label));
    const moreActive = current && extra.includes(current);
    return (
      <nav
        aria-label="Project sections"
        className="mb-6 flex items-center border-b gap-0.5 @[500px]:gap-3"
      >
        {primary
          .map((label) => tabs.find((tab) => tab.label === label)!)
          .map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  "relative inline-flex min-h-12 flex-1 flex-col items-center justify-center gap-1 border-b-2 -mb-px text-[11px] font-medium @[500px]:flex-none @[500px]:flex-row @[500px]:px-2 @[500px]:text-sm",
                  isActive
                    ? "text-primary border-primary"
                    : "text-muted-foreground border-transparent hover:text-foreground",
                )
              }
            >
              <tab.icon size={16} aria-hidden />
              {tab.label}
              {tab.count > 0 && (
                <span className="absolute right-0 top-0 @[500px]:static dash-count">
                  {tab.count}
                  <span className="sr-only"> waiting</span>
                </span>
              )}
            </NavLink>
          ))}
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn(
              "inline-flex flex-1 flex-col justify-center items-center min-h-12 gap-1 border-b-2 -mb-px text-[11px] font-medium @[500px]:flex-none @[500px]:flex-row-reverse @[500px]:px-2 @[500px]:text-sm",
              moreActive
                ? "text-primary border-primary"
                : "text-muted-foreground border-transparent",
            )}
            aria-label={
              moreActive
                ? "More project sections, current section " + current.label
                : "More project sections"
            }
          >
            <ChevronDown size={16} aria-hidden />
            More
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {extra.map((tab) => (
              <DropdownMenuItem key={tab.to} asChild>
                <NavLink className="min-h-11 gap-2 aria-[current=page]:text-primary" to={tab.to}>
                  <tab.icon size={16} />
                  {tab.label}
                  {tab.count > 0 && <span className="dash-count">{tab.count}</span>}
                </NavLink>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    );
  }
  return (
    <nav aria-label="Project sections" className="mb-6">
      <label className="grid gap-1.5 text-sm font-medium @[960px]:hidden">
        Project section
        <select
          className="w-full rounded-lg border bg-card px-3 py-2.5"
          value={current?.to ?? tabs[0].to}
          onChange={(event) => navigate(event.target.value)}
        >
          {tabs.map((tab) => (
            <option key={tab.to} value={tab.to}>
              {tab.label}
              {tab.count ? ` (${tab.count})` : ""}
            </option>
          ))}
        </select>
      </label>
      <div className="hidden @[960px]:flex flex-wrap gap-1 border-b">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              cn(
                "inline-flex items-center gap-1.5 px-2.5 min-h-11 border-b-2 -mb-px text-[13px] font-medium",
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )
            }
          >
            <tab.icon size={16} aria-hidden />
            {tab.label}
            {tab.count > 0 && (
              <span className="dash-count">
                {tab.count}
                <span className="sr-only"> waiting</span>
              </span>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export default function PortalProjectLayout({ loaderData, params }: Route.ComponentProps) {
  const { project, isPm, isStaffOnProject, attention } = loaderData;
  const org = project.organization as Organization;
  const viewer = loaderData.user.role === "user" && loaderData.user.orgRole !== "client_admin";
  const tabs = projectTabs(
    params.id,
    { isPm, isStaffOnProject },
    viewer ? undefined : attention?.counts,
  );

  return (
    <div>
      <Link
        to={loaderData.clientHome ? "/portal/projects" : "/portal"}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-2"
      >
        <ArrowLeft className="size-3.5" />
        All projects
      </Link>

      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold text-foreground tracking-tight">{project.name}</h1>
          {org?.name && <p className="text-sm text-muted-foreground mt-1">{org.name}</p>}
        </div>
        <Badge variant={STATUS_VARIANT[project.status]}>{STATUS_LABEL[project.status]}</Badge>
      </div>

      <div className="mb-6">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
          <span>Overall progress</span>
          <span>{project.progress}%</span>
        </div>
        <Progress value={project.progress} className="h-2" aria-label="Overall progress" />
      </div>

      <ProjectTabs tabs={tabs} clientHome={loaderData.clientHome} />

      <Outlet context={loaderData satisfies ProjectWorkspaceContext} />
    </div>
  );
}
