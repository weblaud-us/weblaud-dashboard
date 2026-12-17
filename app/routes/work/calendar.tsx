import { Link } from "react-router";
import type { Route } from "./+types/calendar";
import { read, workspace, selected } from "~/lib/work.server";
import { staffAction } from "~/lib/staff-services.server";
import { grid, monthName, type Calendar } from "~/lib/work";
import { formatDate } from "~/lib/dates";
import { OperationForm, Panel } from "~/components/portal/operation-form";
type View = {
  calendar: Calendar & { working: string[] };
  next: string | null;
  publish: boolean;
  availability: { name: string; from: string; through: string }[];
  notices: { _id: string; title: string; body: string; author: string; expires: string }[];
};
export async function loader({ request }: Route.LoaderArgs) {
  const { base, user } = await workspace(request);
  return {
    ...(await read<View>(request, "/work/services/calendar" + selected(request))),
    base,
    partner: user.isPartner,
  };
}
export const action = ({ request }: Route.ActionArgs) => staffAction(request, ["announce"]);
function shift(m: string, n: number) {
  return new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
}
export default function CalendarPage({ loaderData: d }: Route.ComponentProps) {
  const { calendar: c } = d;
  return (
    <div className="stack">
      <h1>Calendar & news</h1>
      <p className="muted">
        Dhaka work calendar ·{" "}
        {d.next ? "Next working day " + formatDate(d.next) : "No upcoming workday scheduled"}
      </p>
      <div className="grid gap-4 items-start @[820px]:grid-cols-2">
        <Panel title={monthName(c.month)}>
          <div className="bar">
            <Link className="btn" to={"?month=" + shift(c.month, -1)}>
              Previous
            </Link>
            <Link to="?">Today</Link>
            <Link className="btn" to={"?month=" + shift(c.month, 1)}>
              Next
            </Link>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"].map((v) => (
              <span key={v} className="font-semibold text-xs">
                {v}
              </span>
            ))}
            {grid(c.month).map((date, i) => {
              const holiday = c.holidays.find((h) => h.date === date);
              const off = !c.working.includes(date);
              return date ? (
                <span
                  key={date}
                  aria-label={
                    formatDate(date) +
                    (holiday ? " " + holiday.name : off ? " day off" : " working day")
                  }
                  className={
                    "grid place-items-center rounded-lg min-h-10 " +
                    (date === c.today ? "ring-2 ring-inset ring-primary " : "") +
                    (holiday
                      ? "bg-primary/10 font-bold text-primary"
                      : off
                        ? "bg-muted text-muted-foreground line-through"
                        : "")
                  }
                >
                  {+date.slice(-2)}
                  {holiday && "*"}
                </span>
              ) : (
                <span key={i} />
              );
            })}
          </div>
          <small>Crossed-out dates are days off. An asterisk marks a holiday.</small>
          {c.holidays.map((h) => (
            <p key={h.date}>
              <strong>{formatDate(h.date)}</strong> · {h.name}
            </p>
          ))}
          {d.partner && <Link to={d.base + "/payroll/settings"}>Manage holidays</Link>}
        </Panel>
        <div className="stack">
          <Panel title="Announcements">
            {d.notices.map((n) => (
              <article className="grid gap-1 border-t pt-3" key={n._id}>
                <strong>{n.title}</strong>
                <p className="whitespace-pre-wrap">{n.body}</p>
                <small>
                  {n.author} · Through {formatDate(n.expires)}
                </small>
              </article>
            ))}
            {!d.notices.length && <p>No current announcements.</p>}
            {d.publish && (
              <details>
                <summary className="min-h-11 font-semibold cursor-pointer">
                  New announcement
                </summary>
                <OperationForm intent="announce" submit="Publish" reset>
                  <label>
                    Headline
                    <input required name="title" maxLength={140} />
                  </label>
                  <label>
                    Message
                    <textarea required name="body" maxLength={2000} />
                  </label>
                  <label>
                    Audience
                    <select name="target">
                      <option value="all">All staff</option>
                      <option value="remote">Remote</option>
                      <option value="onsite">Onsite</option>
                      <option value="partners">Partners</option>
                    </select>
                  </label>
                  <label>
                    Show through
                    <input type="date" name="expires" required min={c.today} />
                  </label>
                </OperationForm>
              </details>
            )}
          </Panel>
          <Panel title="Team availability">
            {!d.availability.length && <p>No approved absences this month.</p>}
            {d.availability.map((r) => (
              <p key={r.name + r.from}>
                {r.name} · {formatDate(r.from)} – {formatDate(r.through)}
              </p>
            ))}
            <Link to={d.base + "/leave"}>Manage leave</Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}
