import type { Route } from "./+types/leave";
import { workspace, read } from "~/lib/work.server";
import { staffAction } from "~/lib/staff-services.server";
import { formatDate } from "~/lib/dates";
import { OperationForm, Panel } from "~/components/portal/operation-form";
import { LocalTime } from "~/components/ui/local-time";
type RequestRow = {
  id: string;
  from: string;
  through: string;
  reason: string;
  state: string;
  decision?: string;
  reviewerName: string;
  owner?: string;
  employee?: string;
  decidedAt?: string;
};
type Leave = {
  today: string;
  mine: RequestRow[];
  review: RequestRow[];
  admins: { id: string; name: string }[];
};
export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await workspace(request);
  return {
    ...(await read<Leave>(request, "/work/services/leave")),
    self: user._id,
    admin: user.role === "admin",
  };
}
export const action = ({ request }: Route.ActionArgs) =>
  staffAction(request, ["request", "decide"]);
function RequestCard({ entry: r, self }: { entry: RequestRow; self: string }) {
  return (
    <article id={"record-" + r.id} className="grid gap-2 rounded-xl border p-4">
      <div className="bar">
        <strong>{r.employee || "My request"}</strong>
        <span className="capitalize rounded-md bg-muted px-2 py-1">{r.state}</span>
      </div>
      <p>
        {formatDate(r.from)} – {formatDate(r.through)}
      </p>
      <small>Reviewer · {r.reviewerName}</small>
      <p className="whitespace-pre-wrap">{r.reason}</p>
      {r.decision && <p>Decision · {r.decision}</p>}
      {r.decidedAt && (
        <small>
          <LocalTime value={r.decidedAt} withTime />
        </small>
      )}
      {r.state === "pending" &&
        (r.owner ? (
          <OperationForm
            intent="decide"
            values={{ owner: r.owner, id: r.id }}
            submit="Record decision"
          >
            <label>
              Decision
              <select name="state" required defaultValue="">
                <option value="">Select decision</option>
                <option value="approved">Approve</option>
                <option value="declined">Decline</option>
              </select>
            </label>
            <label>
              Reason shared with employee
              <textarea required name="decision" maxLength={1000} />
            </label>
          </OperationForm>
        ) : (
          <OperationForm
            intent="decide"
            values={{ owner: self, id: r.id, state: "cancelled" }}
            submit="Cancel request"
          />
        ))}
    </article>
  );
}
export default function LeavePage({ loaderData: d }: Route.ComponentProps) {
  return (
    <div className="stack">
      <h1>Leave</h1>
      <p className="muted">
        Approved dates appear on the team calendar. Reasons stay between you and the designated
        administrator. Leave does not change pay or expected hours.
      </p>
      {d.admin && (
        <Panel title="Assigned to me">
          {!d.review.length && <p>No requests assigned.</p>}
          {d.review.map((r) => (
            <RequestCard key={r.id} entry={r} self={d.self} />
          ))}
        </Panel>
      )}
      <div className="grid gap-4 items-start @[750px]:grid-cols-2">
        <Panel title="Request leave">
          {d.admins.length ? (
            <OperationForm intent="request" submit="Send request" reset>
              <label>
                First day
                <input name="from" type="date" required min={d.today} />
              </label>
              <label>
                Last day
                <input name="through" type="date" required min={d.today} />
              </label>
              <label>
                Designated administrator
                <select name="reviewer" required defaultValue="">
                  <option value="">Select administrator</option>
                  {d.admins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Private reason
                <textarea name="reason" maxLength={1000} required />
              </label>
            </OperationForm>
          ) : (
            <p>An active administrator is needed to review your request.</p>
          )}
        </Panel>
        <Panel title="My leave history">
          {d.mine.map((r) => (
            <RequestCard key={r.id} entry={r} self={d.self} />
          ))}
          {!d.mine.length && <p>You haven’t requested leave yet.</p>}
        </Panel>
      </div>
    </div>
  );
}
