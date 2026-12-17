import { Link, type LoaderFunctionArgs } from "react-router";
import { useState } from "react";
import { read, baseFor, selected, workspace } from "~/lib/work.server";
import { hours, type TeamOverview } from "~/lib/work";
import { Heading, Stats, Chip } from "./shared";
import type { Route } from "./+types/team-hours";
export async function loader({ request }: LoaderFunctionArgs) {
  await workspace(request, true);
  return {
    base: baseFor(request),
    ...(await read<TeamOverview>(request, "/timesheets/team" + selected(request))),
  };
}
export default function Team({
  loaderData: { base, calendar, counts, members, daily },
}: Route.ComponentProps) {
  const [table, setTable] = useState(false),
    max = Math.max(1, ...daily.flatMap((d) => [d.expectedMinutes, d.submittedMinutes]));
  return (
    <div className="stack">
      <Heading title="Team hours" calendar={calendar} />
      <Stats
        items={[
          ["Submitted", hours(daily.reduce((n, d) => n + d.submittedMinutes, 0))],
          ["Remote people", counts.remote],
          ["Ready for review", counts.ready],
          ["Returned days", counts.returnedDays],
        ]}
      />
      <section className="panel stack">
        <h2>Monthly review</h2>
        {members.length === 0 && <p className="muted">No remote team members for this month.</p>}
        {[...members]
          .sort((a, b) => Number(b.state === "ready") - Number(a.state === "ready"))
          .map(({ user: u, totals: t, state, isSelf, expectedMinutes }) => (
            <div className="section stack" key={u._id}>
              <div className="bar">
                <b>
                  {u.firstName} {u.lastName} {isSelf && "· You cannot approve your own work"}
                </b>
                <Chip value={state} />
                <span>
                  {hours(t.submittedMinutes)} / {hours(expectedMinutes)}
                </span>
                <Link
                  className="btn"
                  to={base + "/team-hours/" + u._id + "?month=" + calendar.month}
                >
                  Review →
                </Link>
              </div>
              <progress
                value={Math.min(t.submittedMinutes, expectedMinutes)}
                max={expectedMinutes || 1}
              />
              <small>
                {t.submittedDays} submitted · {t.draftDays} drafts · {t.returnedDays} returned ·{" "}
                {t.missingDays.length} missing
              </small>
            </div>
          ))}
      </section>
      <section className="panel stack">
        <div className="bar">
          <h2>Daily hours</h2>
          <button className="btn" onClick={() => setTable(!table)}>
            {table ? "Chart" : "Table"}
          </button>
        </div>
        {table ? (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Submitted</th>
                <th>Expected</th>
              </tr>
            </thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.date} className="text-center">
                  <td>{d.date}</td>
                  <td>{hours(d.submittedMinutes)}</td>
                  <td>{hours(d.expectedMinutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <>
            <div className="chart">
              {daily.map((d) => (
                <div
                  key={d.date}
                  title={d.date + " · " + hours(d.submittedMinutes)}
                  style={{ background: !d.expectedMinutes ? "#ffae3314" : undefined }}
                >
                  <span style={{ height: (d.submittedMinutes / max) * 100 + "%" }} />
                  {d.expectedMinutes > 0 && (
                    <i style={{ bottom: (d.expectedMinutes / max) * 100 + "%" }} />
                  )}
                </div>
              ))}
            </div>
            <small>
              Day 1 – {daily.length} · Blue bars show submitted work. Horizontal marks show expected
              hours.
            </small>
          </>
        )}
      </section>

    </div>
  );
}
