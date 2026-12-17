import { Link } from "react-router";
import { read } from "~/lib/work.server";
import { requireAdminUser } from "~/lib/session.server";
import { Panel } from "~/components/portal/operation-form";
import type { Route } from "./+types/support";
type Issue = {
  _id: string;
  project: string;
  projectName: string;
  title: string;
  age: number;
  assignee?: string;
  status: string;
};
export async function loader({ request }: Route.LoaderArgs) {
  await requireAdminUser(request);
  return read<Issue[]>(request, "/portal/support/queue");
}
export default function Support({ loaderData: issues }: Route.ComponentProps) {
  return (
    <div className="grid gap-5">
      <h1 className="text-2xl font-semibold">Support queue</h1>
      <Panel title={`Unresolved issues (${issues.length})`}>
        <p className="text-sm text-muted-foreground">
          Oldest updates first. The project manager owns triage.
        </p>
        {issues.map((row) => (
          <Link
            key={row._id}
            to={`/cpadmin/client-projects/${row.project}/delivery#record-${row._id}`}
            className="rounded-lg border p-4 hover:bg-accent"
          >
            <strong>{row.title}</strong>
            <p className="text-sm mt-1">
              {row.projectName} · {row.status.replaceAll("_", " ")} · {row.age} days since update
            </p>
            {!row.assignee && <span className="text-warning-ink text-sm">Unassigned</span>}
          </Link>
        ))}
        {!issues.length && <p>No unresolved issues.</p>}
      </Panel>
    </div>
  );
}
