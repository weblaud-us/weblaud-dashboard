import { ArrowRight, FileChartColumn } from "lucide-react";
import { Link } from "react-router";
import { formatMonth } from "~/lib/finance";
import { latestPublished, type PublishedReport } from "~/lib/finance-reports";
import { LocalTime } from "~/components/ui/local-time";

export function LatestReport({
  items,
  base,
}: {
  items: readonly PublishedReport[] | null | undefined;
  base: string;
}) {
  if (items === undefined) return null;
  const latest = items && latestPublished(items);
  const archive = base + "/reports";
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border bg-card px-4 py-3 shadow-surface sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <FileChartColumn aria-hidden className="size-5 shrink-0 text-primary-bright" />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">
            {latest ? (
              <Link
                className="inline-flex min-h-8 items-center hover:underline"
                to={archive + "/" + latest.month}
              >
                {formatMonth(latest.month)} financial report
              </Link>
            ) : (
              "Monthly financial reports"
            )}
          </h2>
          <p className="text-xs text-muted-foreground">
            {latest?.publishedAt ? (
              <>
                Published <LocalTime value={latest.publishedAt} /> · Version {latest.version}
              </>
            ) : items === null ? (
              "The latest report is unavailable."
            ) : (
              "No reports published yet."
            )}
          </p>
        </div>
      </div>
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-bright hover:underline"
        to={archive}
      >
        All reports <ArrowRight aria-hidden size={16} />
      </Link>
    </section>
  );
}
