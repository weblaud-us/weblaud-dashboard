import { DownloadLink } from "~/components/portal/download-link";
import type { Route } from "./+types/documents";
import { workspace, read } from "~/lib/work.server";
import { staffAction } from "~/lib/staff-services.server";
import { OperationForm, Panel } from "~/components/portal/operation-form";
import { LocalTime } from "~/components/ui/local-time";
type Documents = {
  files: {
    _id: string;
    owner: string;
    ownerName: string;
    title: string;
    publisher: string;
    previous?: string;
    version: number;
    at: string;
    access: { by: string; at: string }[];
  }[];
  admin: boolean;
  people: { id: string; name: string }[];
};
export async function loader({ request }: Route.LoaderArgs) {
  const { base, user } = await workspace(request);
  return { ...(await read<Documents>(request, "/work/services/documents")), base, self: user._id };
}
export const action = ({ request }: Route.ActionArgs) => staffAction(request, ["publish"]);
function Upload() {
  return (
    <label>
      Private PDF, up to 4 MB
      <input type="file" name="file" required accept="application/pdf,.pdf" />
    </label>
  );
}
export default function EmploymentDocuments({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="stack">
      <h1>Employment files</h1>
      <p className="muted">
        Only the employee and publishing administrator can download these documents. Downloads are
        recorded.
      </p>
      {d.admin && (
        <Panel title="Publish a private document">
          <OperationForm multipart reset intent="publish" submit="Publish document">
            <label>
              Employee
              <select name="owner" required defaultValue="">
                <option value="">Choose an employee</option>
                {d.people.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Document name
              <input name="title" required maxLength={140} />
            </label>
            <Upload />
          </OperationForm>
        </Panel>
      )}
      <Panel title={d.admin ? "My files and published documents" : "My documents"}>
        {!d.files.length && <p>No documents are available yet.</p>}
        {d.files.map((f) => (
          <article className="grid gap-2 border-t pt-4" key={f._id}>
            <div className="bar">
              <strong>
                {f.title} · v{f.version}
              </strong>
              <DownloadLink
                filename="employment-document.pdf"
                className="btn"
                href={d.base + "/employment-documents/" + f._id + "/download"}
              >
                Download PDF
              </DownloadLink>
            </div>
            <small>
              {f.ownerName} · Published <LocalTime value={f.at} withTime />
              {d.files.some((v) => v.previous === f._id) && " · Replaced"}
            </small>
            <details>
              <summary className="cursor-pointer">Download history ({f.access.length})</summary>
              {f.access.map((a, i) => (
                <p key={i}>
                  {a.by} · <LocalTime value={a.at} withTime />
                </p>
              ))}
            </details>
            {d.admin && f.publisher === d.self && !d.files.some((v) => v.previous === f._id) && (
              <details>
                <summary className="cursor-pointer">Replace with a new version</summary>
                <OperationForm
                  multipart
                  reset
                  values={{ previous: f._id }}
                  intent="publish"
                  submit="Publish replacement"
                >
                  <Upload />
                </OperationForm>
              </details>
            )}
          </article>
        ))}
      </Panel>
    </div>
  );
}
