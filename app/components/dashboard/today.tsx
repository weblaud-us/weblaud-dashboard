import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import {
  Link,
  useFetcher,
  useLocation,
  useMatches,
  useRevalidator,
  useRouteLoaderData,
} from "react-router";
import { ArrowRight, CalendarCheck2, CheckCircle2, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "~/components/ui/button";
import { formatShortDate } from "~/lib/dates";

export const groups = {
  blocked: "Blocked",
  overdue: "Overdue",
  today: "Due today",
  upcoming: "Upcoming",
  waiting: "Waiting",
};
export interface TodayPage {
  today: string;
  total: number;
  all: number;
  page: number;
  pages: number;
  alerts: number;
  counts: Record<keyof typeof groups, number>;
  options: { categories: string[]; owners: string[]; projects: { id: string; name: string }[] };
  unavailable: string[];
  items: {
    key: string;
    title: string;
    owner: string;
    action: string;
    category: string;
    when: keyof typeof groups;
    project?: string;
    projectName?: string;
    href: string;
    days: number | null;
    due?: string;
    blocker?: string;
    mention?: string;
  }[];
}
const overview = createContext<{
  alerts?: number | null;
  page?: TodayPage | null;
  path: string;
  retry: () => void;
}>({
  path: "",
  retry: () => {},
});
export function TodayProvider({ area, children }: { area: string; children: ReactNode }) {
  const path = "/" + area + "/today";
  const fetcher = useFetcher<{ page: TodayPage | null }>();
  const leaf = useMatches().at(-1)?.data as { homeAlerts?: number | null } | undefined;
  const fromHome = leaf?.homeAlerts !== undefined;
  const revalidator = useRevalidator();
  const refreshHome = useRef(revalidator);
  refreshHome.current = revalidator;
  const latest = useRef(fetcher);
  latest.current = fetcher;
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      if (fromHome) {
        if (refreshHome.current.state === "idle") void refreshHome.current.revalidate();
      } else if (latest.current.state === "idle") latest.current.load(path + "?limit=5");
    };
    if (!fromHome) refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [path, fromHome]);
  return (
    <overview.Provider
      value={{
        path,
        alerts: fromHome ? leaf?.homeAlerts : undefined,
        page: fetcher.data?.page,
        retry: () => fetcher.load(path + "?limit=5"),
      }}
    >
      {children}
    </overview.Provider>
  );
}

export function TodayShortcut() {
  const { path, page, alerts } = useContext(overview);
  const count = alerts === null ? 0 : (alerts ?? page?.alerts ?? 0);
  return (
    <Link
      to={path}
      className="dash-icon relative"
      title="Today"
      aria-label={
        alerts === null
          ? "Today, count unavailable"
          : `Today, ${count} blocked or due within three days`
      }
    >
      <CalendarCheck2 size={18} />
      {count > 0 && (
        <span className="absolute top-0 right-0 bg-primary text-primary-foreground text-[10px] leading-4 min-w-4 rounded-full font-bold text-center">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

export function TodayRows({ page, compact = false }: { page: TodayPage; compact?: boolean }) {
  const mark = useFetcher();
  const portal = useLocation().pathname.startsWith("/portal");
  const colors = {
    blocked: "text-danger-ink",
    overdue: "text-danger-ink",
    today: "text-warning-ink",
    upcoming: "text-primary",
    waiting: "text-muted-foreground",
  };
  return (
    <>
      {page.unavailable.length > 0 && (
        <p role="alert" className="px-5 py-3 text-sm text-warning-ink">
          Couldn’t load {page.unavailable.join(", ")}. Some actions may be missing.
        </p>
      )}
      {!page.items.length && !page.unavailable.length && (
        <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
          <CheckCircle2 size={17} />
          {compact ? "You’re caught up." : "No actions in this view."}
        </div>
      )}
      <ul className="divide-y">
        {page.items.map((r) => (
          <li key={r.key}>
            <Link
              to={r.href}
              onClick={() => {
                if (r.mention)
                  mark.submit(
                    { intent: "mark-read", id: r.mention },
                    { method: "post", action: portal ? "/portal" : "/cpadmin/today" },
                  );
              }}
              className="flex min-w-0 gap-3 items-center px-4 sm:px-5 py-3 hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs">
                  <span className={`font-semibold ${colors[r.when]}`}>
                    {groups[r.when]}
                    {r.when === "waiting" && r.days !== null
                      ? r.days
                        ? ` ${r.days}d`
                        : " since today"
                      : r.due && r.when !== "today"
                        ? ` · ${formatShortDate(r.due)}`
                        : ""}
                  </span>
                  <span className="text-muted-foreground">{r.category}</span>
                </div>
                <p className="mt-1 text-sm font-semibold [overflow-wrap:anywhere] line-clamp-2">
                  {r.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  {[r.projectName, r.owner].filter(Boolean).join(" · ")}
                  <span className="sm:hidden text-primary"> · {r.action}</span>
                </p>
                {r.blocker && !compact && (
                  <p className="mt-2 text-sm text-ink-secondary [overflow-wrap:anywhere]">
                    {r.blocker}
                  </p>
                )}
              </div>
              <span className="text-xs font-semibold text-primary hidden sm:block max-w-28 text-right">
                {r.action}
              </span>
              <ChevronRight size={16} className="text-muted-foreground shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
export function TodayPreview({ fallback }: { fallback?: ReactNode }) {
  const { page, path, retry } = useContext(overview);
  const portal = useRouteLoaderData("routes/portal/layout");
  if (portal?.newHome && portal.user.role === "employee") return null;
  return (
    <section
      aria-label="Today"
      className="min-w-0 rounded-xl border bg-card shadow-surface overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b">
        <h2 className="text-base font-semibold flex gap-2 items-center">
          <CalendarCheck2 size={18} className="text-primary" />
          Today
        </h2>
        <Link
          to={path}
          className="text-sm text-primary inline-flex items-center gap-1 min-h-9 font-medium"
        >
          View all {page?.total ? `(${page.total})` : ""}
          <ArrowRight size={15} />
        </Link>
      </div>
      {page === undefined ? (
        <p className="p-5 text-sm text-muted-foreground" role="status">
          Checking your actions…
        </p>
      ) : page ? (
        <TodayRows compact page={page} />
      ) : (
        <>
          <div role="alert" className="p-4 flex flex-wrap items-center gap-3 text-sm">
            Couldn’t load today’s actions.
            <Button variant="outline" onClick={retry}>
              <RefreshCw />
              Retry
            </Button>
          </div>
          {fallback}
        </>
      )}
    </section>
  );
}
