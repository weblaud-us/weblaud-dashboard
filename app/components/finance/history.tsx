import { Link } from "react-router";
import type { HistoryRow } from "~/lib/finance";
import { ACTION_LABEL, describeChanges, SUBJECT_LABEL } from "~/lib/finance";
import { LocalTime } from "~/components/ui/local-time";
import { cn } from "~/lib/utils";

const ACTION_DOT: Record<HistoryRow["action"], string> = {
  created: "bg-muted-foreground",
  imported: "bg-muted-foreground/70",
  updated: "bg-muted-foreground",
  deleted: "bg-red-400",
  restored: "bg-muted-foreground",
};

/** What a row changed: "Amount 1,000 → 1,200", or the values it was added or deleted with. */
export function HistoryChanges({ row, compact = false }: { row: HistoryRow; compact?: boolean }) {
  const isEdit = row.before && row.after;
  // Only an edit, or the row that first recorded the values, needs them: a
  // delete or restore leaves the values as they were. In the long list on the
  // History tab only edits list fields; the label says the rest.
  if (!isEdit && (compact || row.action === "deleted" || row.action === "restored")) return null;
  const changes = describeChanges(row);
  if (changes.length === 0) return null;
  return (
    <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {changes.map((change) => (
        <div key={change.field} className="contents">
          <dt className="text-muted-foreground">{change.label}</dt>
          <dd className="min-w-0 break-words text-ink-secondary">
            {isEdit ? (
              <>
                <span className="text-muted-foreground line-through decoration-white/25">{change.from}</span>
                <span className="mx-1.5 text-muted-foreground" aria-label="changed to">
                  →
                </span>
                {change.to}
              </>
            ) : (
              change.to || change.from
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * History rows, newest first. `base` links entries to their page; leave it
 * out on an entry's own page.
 */
export function HistoryList({ rows, base }: { rows: HistoryRow[]; base?: string }) {
  return (
    <ol className="divide-y divide-border">
      {rows.map((row) => (
        <li key={row._id} className="flex gap-3 px-4 py-3">
          <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", ACTION_DOT[row.action])} aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-foreground">
              <span className="font-medium text-foreground">{row.actorName}</span>{" "}
              <span className="text-ink-secondary">{ACTION_LABEL[row.action].toLowerCase()}</span>{" "}
              {base ? (
                <>
                  <span className="text-muted-foreground">{SUBJECT_LABEL[row.entity].toLowerCase()}</span>{" "}
                  {row.entity === "entry" ? (
                    <Link to={`${base}/transactions/${row.entityId}`} className="text-foreground hover:text-primary-bright">
                      {row.label}
                    </Link>
                  ) : (
                    <span className="text-foreground">{row.label}</span>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground">this entry</span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              <LocalTime value={row.at} withTime />
              {row.action === "imported" && row.reason && <> · {row.reason}</>}
            </p>
            {row.reason && row.action !== "imported" && (
              <p className="mt-1 text-xs text-ink-secondary">
                <span className="text-muted-foreground">Reason: </span>
                {row.reason}
              </p>
            )}
            <HistoryChanges row={row} compact={!!base} />
          </div>
        </li>
      ))}
    </ol>
  );
}
