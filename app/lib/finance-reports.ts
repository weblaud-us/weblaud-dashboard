import type { FinanceEntry, FinanceReport, Flows, Money } from "./finance";

export interface ReportSummary {
  month: string;
  version: number;
  publishedAt: string | null;
  hasDraft: boolean;
  stale: boolean;
  blocked: number;
}

export interface ReportArchive {
  items: ReportSummary[];
  canEdit: boolean;
}

/** Monthly snapshots intentionally exclude live account, audit and private note fields. */
type StatementEntry = Pick<
  FinanceEntry,
  | "_id"
  | "type"
  | "amount"
  | "currency"
  | "rate"
  | "month"
  | "date"
  | "description"
  | "category"
  | "clientSource"
  | "person"
  | "value"
>;

export interface ReportDetail extends ReportSummary {
  isDraft: boolean;
  revision: string;
  commentary: string;
  publisher: string | null;
  versions: number[];
  report: FinanceReport;
  previous: Flows;
  opening: { balance: Money; owed: Money; cash: Money };
  entries: StatementEntry[];
  issues: { id: string; description: string; reason: string }[];
  obligations: { title: string; status: string; amount: number; currency: string }[];
}

export type PublishedReport = Pick<ReportSummary, "month" | "version" | "publishedAt">;

/** The API sorts by reporting month. Keep drafts and review metadata off the home page. */
export function latestPublished(items: readonly PublishedReport[]) {
  const report = items.find((item) => item.version > 0 && item.publishedAt);
  return (
    report && { month: report.month, version: report.version, publishedAt: report.publishedAt }
  );
}

/** Allow only valid month paths and a single selector for both the page and its PDF. */
export function reportPath(month: string, params: URLSearchParams, pdf = false) {
  const versions = params.getAll("version");
  const drafts = params.getAll("draft");
  if (
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
    versions.length + drafts.length > 1 ||
    (versions.length && (!/^[1-9]\d*$/.test(versions[0]) || !Number.isSafeInteger(+versions[0]))) ||
    (drafts.length && drafts[0] !== "1")
  )
    return null;
  const query = drafts.length ? "?draft=1" : versions.length ? "?version=" + versions[0] : "";
  return "/reports/" + month + (pdf ? "/pdf" : "") + query;
}

export function previousMonth(month: string) {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() - 1);
  return date.toISOString().slice(0, 7);
}
