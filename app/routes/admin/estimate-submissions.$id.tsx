import { LeadPipelineActions } from "~/components/admin/lead-pipeline";
import { handleLeadPipelineIntent, resumeConversion } from "~/lib/lead-actions.server";
export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  form.set("id", params.id);
  return (
    (await handleLeadPipelineIntent(request, form, "/estimates/admin")) ?? {
      error: "Unknown action.",
    }
  );
}
import { Link } from "react-router";
import type { Route } from "./+types/estimate-submissions.$id";
import { apiFetch } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { EstimateSubmission } from "~/lib/types";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";
import { LeadPipelineCard } from "~/components/admin/lead-pipeline-card";
import { LocalTime } from "~/components/ui/local-time";

export async function loader({ request, params }: Route.LoaderArgs) {
  const submission = await callAdminApi(request, (accessToken) =>
    apiFetch<EstimateSubmission>(`/estimates/admin/${params.id}`, { accessToken }),
  );
  return { submission, resume: await resumeConversion(request, "estimates-" + params.id) };
}

function usd(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function AdminEstimateSubmissionDetail({ loaderData }: Route.ComponentProps) {
  const { submission } = loaderData;
  const { selection, result } = submission;

  return (
    <div className="max-w-5xl">
      <AdminPageHeader
        title={submission.name}
        description={submission.company || submission.email}
        backTo="/cpadmin/estimate-submissions"
        actions={
          <Badge variant={submission.status === "new" ? "default" : "secondary"}>
            {submission.status === "new" ? "New" : "Read"}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Estimate</CardTitle>
              <CardDescription>What the calculator quoted them.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-border bg-card shadow-surface p-4">
                  <p className="text-muted-foreground text-xs mb-1">Estimated cost</p>
                  <p className="text-foreground text-lg font-medium">
                    {usd(result.costMin)} – {usd(result.costMax)}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card shadow-surface p-4">
                  <p className="text-muted-foreground text-xs mb-1">Timeline</p>
                  <p className="text-foreground text-lg font-medium">
                    {result.totalWeeks} week{result.totalWeeks === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <dl className="space-y-2 pt-3 border-t border-border">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Project type</dt>
                  <dd className="text-foreground">{selection.projectTypeTitle}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Delivery speed</dt>
                  <dd className="text-foreground">{selection.speedLabel}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Features picked</CardTitle>
              <CardDescription>{selection.featureTitles.length} selected.</CardDescription>
            </CardHeader>
            <CardContent>
              {selection.featureTitles.length === 0 ? (
                <p className="text-sm text-muted-foreground">No features selected.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selection.featureTitles.map((feature) => (
                    <span
                      key={feature}
                      className="rounded-md border border-border bg-muted px-2.5 py-1 text-xs text-ink-secondary"
                    >
                      {feature}
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {submission.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notes from the lead</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-ink-secondary whitespace-pre-wrap">{submission.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="text-foreground break-all text-right">
                    <a href={`mailto:${submission.email}`} className="text-primary hover:underline">
                      {submission.email}
                    </a>
                  </dd>
                </div>
                {submission.phone && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Phone</dt>
                    <dd className="text-foreground">{submission.phone}</dd>
                  </div>
                )}
                {submission.company && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Company</dt>
                    <dd className="text-foreground">{submission.company}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Received</dt>
                  <dd className="text-foreground">
                    <LocalTime value={submission.createdAt} withTime />
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {submission.email && (
            <div className="flex gap-2">
              <LeadPipelineActions
                resume={loaderData.resume}
                leadId={submission._id}
                lead={submission}
                email={submission.email}
                name={submission.name || submission.email}
                company={submission.company}
              />
            </div>
          )}
          <LeadPipelineCard lead={submission} />
        </div>
      </div>

      <p className="mt-6">
        <Link
          to="/cpadmin/estimate-submissions"
          className="text-xs text-muted-foreground hover:text-ink-secondary transition-colors"
        >
          ← Back to estimate submissions
        </Link>
      </p>
    </div>
  );
}
