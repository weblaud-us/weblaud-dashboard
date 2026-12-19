import { useSearchParams, useSubmit } from "react-router";
import { History } from "lucide-react";
import type { Route } from "./+types/history";
import { readFinance } from "~/lib/finance.server";
import type { HistoryRow, HistorySubject } from "~/lib/finance";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { requestPageUrl } from "~/lib/request-url";
import { useFinance } from "~/components/finance/shared";
import { HistoryList } from "~/components/finance/history";
import { AdminPagination } from "~/components/admin/pagination";
import { EmptyState } from "~/components/admin/empty-state";
import { Select } from "~/components/ui/select";

const SUBJECTS: Array<[HistorySubject, string]> = [
  ["entry", "Entries"],
  ["person", "People"],
  ["settings", "Settings"],
  ["obligation", "Fund items"],
  ["report", "Monthly reports"],
  ["access", "Who has access"],
];

export async function loader({ request }: Route.LoaderArgs) {
  const url = requestPageUrl(request);
  const { page, limit } = readPageParams(url);
  const entity = url.searchParams.get("entity");
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (SUBJECTS.some(([value]) => value === entity)) query.set("entity", entity!);
  const history = await readFinance<{ items: HistoryRow[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
    request,
    `/history?${query}`,
  );
  redirectPastLastPage(url, history.meta);
  return { history };
}

export default function FinanceHistory({ loaderData }: Route.ComponentProps) {
  const { history } = loaderData;
  const { base } = useFinance();
  const [params] = useSearchParams();
  const submit = useSubmit();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground max-w-2xl">
          Every change ever made in Finance, with who made it. Nobody can edit or remove this list.
        </p>
        <Select
          aria-label="Show changes to"
          className="w-auto py-2"
          defaultValue={params.get("entity") ?? ""}
          onChange={(e) => {
            const next = new URLSearchParams();
            if (e.target.value) next.set("entity", e.target.value);
            if (params.get("limit")) next.set("limit", params.get("limit")!);
            submit(next, { method: "get", preventScrollReset: true });
          }}
        >
          <option value="">All changes</option>
          {SUBJECTS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <div className="rounded-xl border border-border bg-card shadow-surface">
        {history.items.length === 0 ? (
          <EmptyState icon={History} title="Nothing recorded yet" description="Changes show here as they are made." />
        ) : (
          <HistoryList rows={history.items} base={base} />
        )}
      </div>

      <AdminPagination meta={history.meta} noun="changes" />
    </div>
  );
}
