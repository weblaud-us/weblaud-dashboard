import { hours, monthName, type ReviewDay } from "~/lib/work";
import { formatDate } from "~/lib/dates";
import { LocalTime } from "~/components/ui/local-time";
export function MonthReport({ days, month }: { days: ReviewDay[]; month: string }) {
  const submitted = days
    .filter((day) => day.status === "submitted")
    .sort((a, b) => b.date.localeCompare(a.date));
  const minutes = submitted.reduce((sum, d) => sum + (d.status === "submitted" ? d.minutes : 0), 0);
  return (
    <details className="panel">
      <summary className="min-h-11 cursor-pointer font-semibold">
        Work report · {monthName(month)} · {hours(minutes)} submitted
      </summary>
      <p className="text-sm text-muted-foreground my-2">
        Only submitted entries appear here. Monthly approval and payment are separate.
      </p>
      {!submitted.length && <p>No submitted entries this month.</p>}
      <ol className="divide-y">
        {submitted.map(
          (d) =>
            d.status === "submitted" && (
              <li className="py-3 [overflow-wrap:anywhere]" key={d.date}>
                <strong>
                  {formatDate(d.date)} · {hours(d.minutes)}
                </strong>
                <p className="whitespace-pre-wrap mt-1">{d.note}</p>
                {d.submittedAt && (
                  <small>
                    Received <LocalTime value={d.submittedAt} withTime />
                  </small>
                )}
              </li>
            ),
        )}
      </ol>
    </details>
  );
}
