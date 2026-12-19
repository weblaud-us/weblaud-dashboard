import { useState } from "react";
import { ArrowLeft, CircleAlert, Download, FilePenLine } from "lucide-react";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { MonthlyStatement } from "~/components/finance/monthly-statement";
import { useFinance } from "~/components/finance/shared";
import { DownloadLink } from "~/components/portal/download-link";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { LocalTime } from "~/components/ui/local-time";
import { financeBase, formatMonth } from "~/lib/finance";
import type { ReportDetail } from "~/lib/finance-reports";
import { reportRequest } from "~/lib/finance-reports.server";
import { readFinance, writeFinance } from "~/lib/finance.server";
import { requestPageUrl } from "~/lib/request-url";
import type { Route } from "./+types/report";

export const headers: Route.HeadersFunction = () => ({ "Cache-Control": "private, no-store" });

export async function loader({ request, params }: Route.LoaderArgs) {
  const { path, canEdit } = await reportRequest(request, params.month);
  const detail = await readFinance<ReportDetail>(request, path);
  return { detail, canEdit };
}

export async function action({ request, params }: Route.ActionArgs) {
  const { canEdit } = await reportRequest(request, params.month);
  if (!canEdit)
    throw data({ message: "Only partner admins can publish reports." }, { status: 403 });
  const form = await request.formData();
  const intent = form.get("intent");
  const revision = form.get("revision");
  const commentary = form.get("commentary");
  if (intent !== "save" && intent !== "publish" && intent !== "revise")
    throw data({ message: "Choose a report action." }, { status: 400 });
  if (
    intent !== "revise" &&
    (typeof revision !== "string" ||
      !revision ||
      typeof commentary !== "string" ||
      commentary.length > 5000)
  )
    return data(
      { error: "Check the draft and keep the report notes within 5,000 characters." },
      { status: 400 },
    );

  const path = "/reports/" + params.month;
  const { result, headers } = await writeFinance<ReportDetail>(
    request,
    intent === "save" ? "PATCH" : "POST",
    intent === "save" ? path : path + "/" + intent,
    intent === "revise" ? {} : { commentary, revision },
  );
  if (!result.ok) return data({ error: result.error }, { status: 400, headers });
  if (intent === "save") return data({ saved: true }, { headers });
  const base = financeBase(requestPageUrl(request).pathname);
  return redirect(
    base + path + (intent === "revise" ? "?draft=1" : "?version=" + result.saved.version),
    { headers },
  );
}

export const meta: Route.MetaFunction = ({ params }) => [
  { title: formatMonth(params.month) + " financial report · WebLaud" },
];

function DraftEditor({
  detail,
  feedback,
}: {
  detail: ReportDetail;
  feedback: Route.ComponentProps["actionData"];
}) {
  const { base } = useFinance();
  const navigation = useNavigation();
  const [notes, setNotes] = useState(detail.commentary);
  const [confirming, setConfirming] = useState(false);
  const busy = navigation.state !== "idle";
  const publishing = navigation.formData?.get("intent") === "publish";
  const blocked = detail.blocked > 0 || detail.issues.length > 0;
  const changed = notes !== detail.commentary;
  const canPublish = !detail.stale && !blocked && !changed;
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 text-sm shadow-surface sm:p-5">
      {blocked && (
        <div className="space-y-2 rounded-lg border border-danger-ink/40 p-4">
          <h3 className="flex items-center gap-2 font-semibold text-danger-ink">
            <CircleAlert size={18} aria-hidden /> Review required before publication
          </h3>
          <ul className="list-disc space-y-1 pl-5">
            {detail.issues.map((issue) => (
              <li key={issue.id}>
                {issue.description} · {issue.reason}
              </li>
            ))}
          </ul>
          <Link
            className="inline-flex min-h-11 items-center font-medium text-primary-bright hover:underline"
            to={base + "/transactions?show=review"}
          >
            Review transactions
          </Link>
          <p className="text-muted-foreground">
            After resolving these entries, save and refresh this draft.
          </p>
        </div>
      )}
      {detail.stale && (
        <p role="status" className="font-medium">
          The ledger changed. Save and refresh the draft, then check the updated figures before
          publishing.
        </p>
      )}
      <Form method="post" className="space-y-3" aria-busy={busy}>
        <input type="hidden" name="revision" value={detail.revision} />
        <div>
          <label htmlFor="report-notes" className="font-semibold">
            Report notes
          </label>
          <p id="report-notes-help" className="mt-1 text-muted-foreground">
            Partners will see these notes in the report and PDF. Save changes before downloading the
            draft.
          </p>
        </div>
        <textarea
          id="report-notes"
          aria-describedby="report-notes-help"
          className="block min-h-28 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-base leading-relaxed focus-visible:outline-2 focus-visible:outline-ring"
          name="commentary"
          maxLength={5000}
          rows={4}
          value={notes}
          readOnly={busy}
          onChange={(event) => {
            setNotes(event.target.value);
            setConfirming(false);
          }}
        />
        {!busy &&
          feedback &&
          ("error" in feedback ? (
            <p role="alert" className="text-danger-ink">
              {feedback.error}
            </p>
          ) : (
            !changed && <p role="status">Draft saved and refreshed.</p>
          ))}
        {confirming && canPublish ? (
          <div className="space-y-3 rounded-lg border bg-muted/50 p-4">
            <p role="status">
              Publish {formatMonth(detail.month)} to all partners? This version will stay in the
              archive. Corrections will require a new version.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                className="min-h-11"
                type="submit"
                name="intent"
                value="publish"
                disabled={busy}
              >
                {publishing ? "Publishing…" : "Confirm publication"}
              </Button>
              <Button
                className="min-h-11"
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Button
              className="min-h-11"
              type="submit"
              name="intent"
              value="save"
              disabled={busy}
              variant={canPublish ? "outline" : "default"}
            >
              {busy && !publishing ? "Saving…" : "Save and refresh"}
            </Button>
            <Button
              className="min-h-11"
              type="button"
              disabled={busy || !canPublish}
              onClick={() => setConfirming(true)}
            >
              Publish report
            </Button>
            {changed && (
              <span className="text-muted-foreground">Save the notes before publishing.</span>
            )}
          </div>
        )}
      </Form>
    </section>
  );
}

export default function Report({
  loaderData: { detail, canEdit },
  actionData,
}: Route.ComponentProps) {
  const { base } = useFinance();
  const navigation = useNavigation();
  const archive = base + "/reports";
  const path = archive + "/" + detail.month;
  const title = formatMonth(detail.month);
  const versions = [...detail.versions].sort((a, b) => b - a);
  const latest = !detail.isDraft && detail.version === versions[0];
  const selector = detail.isDraft ? "draft=1" : "version=" + detail.version;
  return (
    <article className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
      <header>
        <Link
          className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary-bright hover:underline"
          to={archive + "?year=" + detail.month.slice(0, 4)}
        >
          <ArrowLeft aria-hidden size={16} /> All reports
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex flex-wrap items-center gap-3 text-xl font-semibold tracking-tight sm:text-2xl">
              {title} financial report
              <Badge variant="secondary">
                {detail.isDraft ? "Draft" : "Version " + detail.version}
              </Badge>
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {detail.isDraft ? (
                "Only partner admins can see this draft."
              ) : (
                <>
                  Published{" "}
                  {detail.publishedAt && <LocalTime value={detail.publishedAt} withTime />}
                  {detail.publisher && " by " + detail.publisher}
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canEdit && latest && !detail.hasDraft && (
              <Form method="post">
                <Button
                  className="min-h-11"
                  variant="outline"
                  name="intent"
                  value="revise"
                  disabled={navigation.state !== "idle"}
                >
                  <FilePenLine aria-hidden />
                  {navigation.formData?.get("intent") === "revise"
                    ? "Creating draft…"
                    : "Create revision"}
                </Button>
              </Form>
            )}
            <DownloadLink
              href={path + "/pdf?" + selector}
              filename={`WebLaud-Finance-${detail.month}-${detail.isDraft ? "draft" : "v" + detail.version}.pdf`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border bg-card px-4 text-sm font-medium hover:bg-accent"
            >
              <Download size={16} aria-hidden /> {detail.isDraft ? "Draft PDF" : "Download PDF"}
            </DownloadLink>
          </div>
        </div>
        {(versions.length > 1 || (canEdit && detail.hasDraft && versions.length > 0)) && (
          <nav className="mt-4 flex flex-wrap items-center gap-2" aria-label="Report versions">
            {canEdit && detail.hasDraft && (
              <Button asChild className="min-h-11" variant={detail.isDraft ? "secondary" : "ghost"}>
                <Link to={path + "?draft=1"} aria-current={detail.isDraft ? "page" : undefined}>
                  Draft
                </Link>
              </Button>
            )}
            {versions.map((version) => {
              const selected = !detail.isDraft && detail.version === version;
              return (
                <Button
                  asChild
                  key={version}
                  className="min-h-11"
                  variant={selected ? "secondary" : "ghost"}
                >
                  <Link
                    to={path + "?version=" + version}
                    aria-current={selected ? "page" : undefined}
                  >
                    Version {version}
                    {version === versions[0] && " (latest)"}
                  </Link>
                </Button>
              );
            })}
          </nav>
        )}
        {canEdit && latest && detail.stale && (
          <p className="mt-3 text-sm">
            The ledger has changed since this report was published. The published figures are
            unchanged.
          </p>
        )}
        {!detail.isDraft && actionData && "error" in actionData && (
          <p role="alert" className="mt-3 text-sm text-danger-ink">
            {actionData.error}
          </p>
        )}
      </header>
      {detail.isDraft && canEdit ? (
        <DraftEditor key={detail.month + detail.revision} detail={detail} feedback={actionData} />
      ) : (
        detail.commentary && (
          <section className="rounded-xl border bg-card p-5 shadow-surface">
            <h3 className="font-semibold">Report notes</h3>
            <p className="mt-2 max-w-prose whitespace-pre-wrap text-sm leading-relaxed">
              {detail.commentary}
            </p>
          </section>
        )
      )}
      <MonthlyStatement detail={detail} />
    </article>
  );
}
