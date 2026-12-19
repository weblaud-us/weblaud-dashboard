import { ArrowRight, Files, FilePenLine } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { useFinance } from "~/components/finance/shared";
import { Button } from "~/components/ui/button";
import { LocalTime } from "~/components/ui/local-time";
import { formatMonth } from "~/lib/finance";
import type { ReportArchive } from "~/lib/finance-reports";
import { readFinance } from "~/lib/finance.server";
import type { Route } from "./+types/reports";

export const headers: Route.HeadersFunction = () => ({ "Cache-Control": "private, no-store" });

export async function loader({ request }: Route.LoaderArgs) {
  return readFinance<ReportArchive>(request, "/reports");
}

export const meta: Route.MetaFunction = () => [{ title: "Monthly financial reports · WebLaud" }];

export default function Reports({ loaderData }: Route.ComponentProps) {
  const { base, canEdit } = useFinance();
  const [params] = useSearchParams();
  const editor = canEdit && loaderData.canEdit;
  const items = loaderData.items.filter((item) => item.version > 0 || (editor && item.hasDraft));
  const years = [...new Set(items.map((item) => item.month.slice(0, 4)))];
  const year = years.find((item) => item === params.get("year")) ?? years[0];
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Monthly financial reports</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {editor
              ? "Review each month after it ends. Publishing shares a fixed copy with all partners."
              : "Open a published report to see its figures, transactions and PDF."}
          </p>
        </div>
        {years.length > 1 && (
          <nav aria-label="Report year" className="flex flex-wrap gap-2">
            {years.map((value) => (
              <Button
                key={value}
                asChild
                variant={year === value ? "secondary" : "ghost"}
                className="min-h-11"
              >
                <Link to={"?year=" + value} aria-current={year === value ? "page" : undefined}>
                  {value}
                </Link>
              </Button>
            ))}
          </nav>
        )}
      </div>
      {!items.length ? (
        <div className="rounded-xl border bg-card p-8 text-center shadow-surface">
          <Files className="mx-auto mb-3 text-muted-foreground" aria-hidden />
          <h3 className="font-medium">
            {editor ? "No completed months yet" : "No reports published yet"}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            {editor
              ? "Draft reports will appear here after month-end."
              : "Reports will appear here when a partner admin publishes them."}
          </p>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border bg-card shadow-surface">
          {items
            .filter((item) => item.month.startsWith(year))
            .map((item) => {
              const path = base + "/reports/" + item.month;
              const title = formatMonth(item.month);
              const published = item.version > 0;
              return (
                <li
                  key={item.month}
                  className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-4 sm:px-5"
                >
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                      {published && item.publishedAt && (
                        <span>
                          Published <LocalTime value={item.publishedAt} /> · Version {item.version}
                        </span>
                      )}
                      {editor && item.hasDraft && (
                        <span className="font-medium text-foreground">
                          {published ? "Revision in draft" : "Draft"}
                          {item.stale && " · Refresh needed"}
                          {item.blocked > 0 && ` · ${item.blocked} to review`}
                        </span>
                      )}
                      {editor && published && !item.hasDraft && item.stale && (
                        <span>Ledger changed since publication</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {published && (
                      <Button asChild className="min-h-11" variant="outline">
                        <Link to={path} aria-label={"View " + title + " report"}>
                          View report <ArrowRight aria-hidden />
                        </Link>
                      </Button>
                    )}
                    {editor && item.hasDraft && (
                      <Button
                        asChild
                        className="min-h-11"
                        variant={published ? "ghost" : "outline"}
                      >
                        <Link to={path + "?draft=1"} aria-label={"Review " + title + " draft"}>
                          <FilePenLine aria-hidden /> Review draft
                        </Link>
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
        </ul>
      )}
    </section>
  );
}
