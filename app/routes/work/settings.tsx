import { useState } from "react";
import { Link, useFetcher, type LoaderFunctionArgs, type ActionFunctionArgs } from "react-router";
import { baseFor, workspace, context, read, send, segment, field } from "~/lib/work.server";
import { grid, hours, type Settings } from "~/lib/work";
import { Heading, Feedback, type Answer } from "./shared";
import type { Route } from "./+types/settings";
export async function loader({ request }: LoaderFunctionArgs) {
  await workspace(request, true);
  const today = (await context(request)).today,
    year = Number(new URL(request.url).searchParams.get("year") || today.slice(0, 4));
  if (!Number.isInteger(year) || year < 2020 || year > 9999)
    throw new Response(null, { status: 400 });
  return {
    today,
    year,
    base: baseFor(request),
    ...(await read<Settings>(request, "/payroll/settings?year=" + year)),
  };
}
export async function action({ request }: ActionFunctionArgs) {
  const f = await request.formData(),
    calendarRevision = Number(field(f, "revision")),
    path = "/payroll/settings",
    a = field(f, "action");
  if (a === "rules")
    return send(request, "PATCH", path, {
      calendarRevision,
      effectiveMonth: field(f, "month"),
      dailyMinutes: Number(field(f, "minutes")),
      offDays: f.getAll("off").map(Number),
    });
  const url = path + "/holidays/" + segment(field(f, "date"));
  return a === "remove"
    ? send(request, "DELETE", url + "?calendarRevision=" + calendarRevision)
    : send(request, "PUT", url, { calendarRevision, name: field(f, "name") });
}
export default function SettingsPage(props: Route.ComponentProps) {
  return <CalendarForm key={props.loaderData.year} {...props} />;
}
function CalendarForm({ loaderData: r }: Route.ComponentProps) {
  const f = useFetcher<Answer>(),
    busy = f.state !== "idle",
    revision = <input name="revision" type="hidden" value={r.calendarRevision} />;
  const current = String(r.year) + r.today.slice(4, 7);
  const rule = [...r.rules]
    .sort((a, b) => b.effectiveMonth.localeCompare(a.effectiveMonth) || b.revision - a.revision)
    .find((v) => v.effectiveMonth <= current)!;
  const [m, setMonth] = useState(String(r.year) + current.slice(4)),
    [minutes, setMinutes] = useState(rule.dailyMinutes),
    [off, setOff] = useState(rule.offDays);
  const n = m
    ? grid(m).filter(
        (d) => d && !off.includes(new Date(d).getUTCDay()) && !r.holidays.some((h) => h.date === d),
      ).length
    : 0;
  return (
    <div className="stack">
      <Link to={r.base + "/payroll"}>← Payroll</Link>
      <Heading title="Work calendar" />
      <Feedback pending={busy} answer={f.data} />
      <div className="split">
        <f.Form className="panel stack" method="post">
          {revision}
          <h2>Working hours</h2>
          <label>
            Effective month
            <input
              required
              type="month"
              name="month"
              value={m}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <label>
            Minutes per day
            <input
              type="number"
              name="minutes"
              required
              min={60}
              max={720}
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            />
          </label>
          <div className="row">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((_, i) => {
              const j = (i + 6) % 7;
              return (
                <label className="check" key={j}>
                  <input
                    type="checkbox"
                    name="off"
                    checked={off.includes(j)}
                    value={j}
                    onChange={() =>
                      setOff(off.includes(j) ? off.filter((x) => x !== j) : [...off, j])
                    }
                  />
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][j]} off
                </label>
              );
            })}
          </div>
          <p className="message info">
            {m.startsWith(String(r.year))
              ? n + " working days · " + hours(n * minutes)
              : "Select the matching holiday year to preview."}{" "}
            · Approved and paid amounts stay frozen.
          </p>
          <button disabled={busy} className="btn primary" name="action" value="rules">
            Save working rules
          </button>
          {r.rules.map((v) => (
            <small key={v.revision}>
              From {v.effectiveMonth} · {hours(v.dailyMinutes)} daily · {v.offDays.length} days off
              weekly
            </small>
          ))}
        </f.Form>
        <section className="panel stack">
          <div className="bar">
            <Link to={"?year=" + (r.year - 1)}>← Previous</Link>
            <h2>Holidays · {r.year}</h2>
            <Link to={"?year=" + (r.year + 1)}>Next →</Link>
          </div>
          <f.Form method="post" className="stack">
            {revision}
            <label>
              Date
              <input
                required
                type="date"
                min={r.year + "-01-01"}
                max={r.year + "-12-31"}
                name="date"
              />
            </label>
            <label>
              Holiday name
              <input required maxLength={80} name="name" />
            </label>
            <button className="btn" disabled={busy} name="action" value="add">
              Save holiday
            </button>
          </f.Form>
          {r.holidays.map((h) => (
            <f.Form method="post" className="section bar" key={h.date}>
              {revision}
              <input type="hidden" name="date" value={h.date} />
              <span>
                {h.date} · {h.name}
              </span>
              <button className="btn" disabled={busy} name="action" value="remove">
                Remove
              </button>
            </f.Form>
          ))}
        </section>
      </div>
    </div>
  );
}
