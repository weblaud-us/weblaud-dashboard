import { randomBytes } from "node:crypto";
import { useState } from "react";
import { workspace, read } from "~/lib/work.server";
import { staffAction } from "~/lib/staff-services.server";
import type { Route } from "./+types/reviews";
import { Panel, OperationForm } from "~/components/portal/operation-form";
import { formatDate } from "~/lib/dates";
import { LocalTime } from "~/components/ui/local-time";
type Goal = {
  _id: string;
  owner: string;
  employee: string;
  reviewerName: string;
  revision: number;
  title: string;
  due: string;
  state: string;
  remindOn?: string;
  notes: { by: string; name: string; at: string; state: string; text: string }[];
};
type Reviews = { goals: Goal[]; admins: { id: string; name: string }[]; today: string };
const label: Record<string, string> = {
  active: "In progress",
  submitted: "Awaiting review",
  changes: "Changes requested",
  completed: "Completed",
};
export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await workspace(request);
  return {
    ...(await read<Reviews>(request, "/work/services/reviews")),
    self: user._id,
    requestId: randomBytes(12).toString("hex"),
  };
}
export const action = ({ request }: Route.ActionArgs) => staffAction(request, ["goal", "review"]);
function GoalCard({ goal: g, self }: { goal: Goal; self: string }) {
  const owner = g.owner === self,
    myTurn = g.state !== "completed" && (owner ? g.state !== "submitted" : g.state === "submitted");
  const values = { id: g._id, revision: g.revision };
  return (
    <div id={"record-" + g._id}>
      <Panel title={g.title}>
        <div className="bar">
          <strong>{label[g.state]}</strong>
          <small>Due {formatDate(g.due)}</small>
        </div>
        <p>
          {g.employee} · Reviewed by {g.reviewerName}
        </p>
        {g.notes.map((n, i) => (
          <div className="border-l-2 pl-3" key={i}>
            <small>
              {n.name} · {label[n.state]} · <LocalTime value={n.at} withTime />
            </small>
            <p className="whitespace-pre-wrap">{n.text}</p>
          </div>
        ))}
        {myTurn && (
          <>
            <OperationForm
              intent="review"
              values={values}
              submit={owner ? "Submit for review" : "Send decision"}
              reset
            >
              {owner ? (
                <input type="hidden" name="state" value="submitted" />
              ) : (
                <label>
                  Decision
                  <select name="state" required defaultValue="">
                    <option value="">Select a decision</option>
                    <option value="changes">Request changes</option>
                    <option value="completed">Complete review</option>
                  </select>
                </label>
              )}
              <label>
                {owner ? "Progress and outcome" : "Private feedback"}
                <textarea name="text" required maxLength={3000} />
              </label>
            </OperationForm>
            <details>
              <summary className="cursor-pointer min-h-11">
                {g.remindOn
                  ? "Today reminder · " + formatDate(g.remindOn)
                  : "Manage in-app reminder"}
              </summary>
              <OperationForm intent="review" values={values} submit="Save reminder">
                <label>
                  Remind me in Today
                  <select name="days">
                    <option value="1">Tomorrow</option>
                    <option value="3">In 3 days</option>
                    <option value="7">In 7 days</option>
                    {g.state === "active" && <option value="0">Turn off</option>}
                  </select>
                </label>
              </OperationForm>
            </details>
          </>
        )}
      </Panel>
    </div>
  );
}
export default function Reviews({ loaderData: d }: Route.ComponentProps) {
  const [filter, setFilter] = useState("all");
  const visible = d.goals.filter(
    (g) =>
      filter === "all" || (filter === "closed" ? g.state === "completed" : g.state !== "completed"),
  );
  return (
    <div className="stack">
      <h1>Private reviews</h1>
      <p className="muted">
        Only you and the designated administrator can see each goal and its feedback. Reminders
        appear in Today.
      </p>
      <div className="grid items-start gap-4 @[800px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="stack">
          <label>
            Show reviews
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All reviews</option>
              <option value="open">In progress</option>
              <option value="closed">Completed</option>
            </select>
          </label>
          {visible.map((g) => (
            <GoalCard goal={g} self={d.self} key={g._id} />
          ))}
          {!visible.length && (
            <Panel title="No reviews here">
              <p>Create a goal and choose an administrator to review your progress.</p>
            </Panel>
          )}
        </div>
        <Panel title="New goal">
          {d.admins.length ? (
            <OperationForm
              intent="goal"
              values={{ requestId: d.requestId }}
              submit="Create goal"
              reset
            >
              <label>
                Goal
                <input name="title" required maxLength={160} />
              </label>
              <label>
                What will success look like?
                <textarea name="text" required maxLength={3000} />
              </label>
              <label>
                Designated administrator
                <select name="reviewer" required defaultValue="">
                  <option value="">Choose an administrator</option>
                  {d.admins.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Review by
                <input name="due" type="date" min={d.today} required />
              </label>
              <label className="check min-h-11 cursor-pointer">
                <input type="checkbox" name="reminder" />
                Remind me on the due date
              </label>
            </OperationForm>
          ) : (
            <p>An active administrator is needed to review this goal.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
