import { LocalTime } from "~/components/ui/local-time";
import { MonthReport } from "~/components/portal/month-report";
import { TodayPreview } from "~/components/dashboard/today";
import { useEffect, useState } from "react";
import {
  useFetcher,
  useSearchParams,
  useBlocker,
  useBeforeUnload,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";
import { read, send, field, segment, selected } from "~/lib/work.server";
import { grid, hours, taka, parseHoursInput, type MyTimesheet } from "~/lib/work";
import { Heading, Feedback, Stats, MonthGrid, Chip, type Answer } from "./shared";
import type { Route } from "./+types/timesheet";
export function loader({ request }: LoaderFunctionArgs) {
  return read<MyTimesheet>(request, "/timesheets/me" + selected(request));
}
export async function action({ request }: ActionFunctionArgs) {
  const f = await request.formData(),
    action = field(f, "action"),
    revision = Number(field(f, "revision")),
    path = "/timesheets/me/days/" + segment(field(f, "date"));
  if (action === "delete") return send(request, "DELETE", path + "?revision=" + revision);
  const minutes = parseHoursInput(field(f, "hours"));
  if (action !== "withdraw" && minutes === null)
    return { ok: false, error: "Enter hours such as 7:30 or 7.5, up to 24 hours." };
  return send(request, "PUT", path, {
    revision,
    action,
    ...(action === "withdraw" ? {} : { note: field(f, "note"), minutes }),
  });
}
export default function Timesheet({ loaderData: r }: Route.ComponentProps) {
  const { calendar: c, eligibility: e, state, totals: t } = r;
  const [params, setParams] = useSearchParams();
  const last = c.today < e.through ? c.today : e.through;
  const selectedDay = params.get("day");
  const date =
    selectedDay &&
    grid(c.month).includes(selectedDay) &&
    selectedDay >= e.from &&
    selectedDay <= last
      ? selectedDay
      : last;
  const pick = (d: string) => setParams({ day: d, month: d.slice(0, 7) });
  const current = r.days.find((d) => d.date === date);
  const [note, setNote] = useState(current?.note ?? ""),
    [time, setTime] = useState(current ? String(current.minutes / 60) : "");
  const f = useFetcher<Answer>(),
    busy = f.state !== "idle";
  const [dirty, setDirty] = useState(false);
  const blocker = useBlocker(dirty);
  useBeforeUnload((event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  useEffect(() => {
    if (!busy && f.data?.ok) {
      setDirty(false);
      if (blocker.state === "blocked") blocker.proceed();
    }
  }, [busy, f.data]);
  useEffect(() => {
    if (dirty) return;
    setTime(current ? hours(current.minutes).replace(/^(\d+)h$/, "$1:00") : "");
    setNote(current?.note ?? "");
  }, [date, current?.updatedAt, dirty]);
  const locked =
    !r.canEdit ||
    date < e.from ||
    date > last ||
    (current?.status === "submitted" && date !== c.today);
  const minutes = parseHoursInput(time),
    change = (n: number) => {
      setTime(Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0"));
      setDirty(true);
    };
  const yesterday = new Date(new Date(c.today).valueOf() - 86400000).toISOString().slice(0, 10);
  const jump = (d: string) => {
    if (d.slice(0, 7) !== c.month || (d >= e.from && d <= last)) pick(d);
  };
  return (
    <div className="stack timesheet">
      <Heading title="My timesheet" calendar={c}>
        <Chip value={state.payment ? "paid" : state.status} />
      </Heading>
      <TodayPreview />
      {r.canEdit && (t.returnedDays > 0 || t.missingDays.length > 0 || t.draftDays > 0) && (
        <div className="bar message info">
          <span>
            {[
              t.returnedDays && `${t.returnedDays} returned`,
              t.draftDays && `${t.draftDays} draft${t.draftDays === 1 ? "" : "s"}`,
              t.missingDays.length &&
                `${t.missingDays.length} missing day${t.missingDays.length === 1 ? "" : "s"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const day =
                r.days.find((d) => d.status === "returned") ??
                r.days.find((d) => d.status === "draft");
              const target = day?.date ?? t.missingDays[0];
              if (target) pick(target);
            }}
          >
            Review entry
          </button>
        </div>
      )}
      <Stats
        items={[
          [
            "Submitted",
            hours(t.submittedMinutes),
            "of " + hours(c.expectedMinutes) + " · drafts excluded",
          ],
          [
            "Working days",
            t.submittedWorkingDays + " / " + e.eligibleWorkingDays,
            "Eligible this month",
          ],
          [
            "Needs attention",
            t.missingDays.length + t.draftDays + t.returnedDays,
            t.missingDays.length + " missing · " + t.draftDays + " drafts",
          ],
          [
            state.payment ? "Paid" : state.approval ? "Approved base" : "Estimated pay",
            state.payment ? taka(state.payment.amount) : r.estimate ? taka(r.estimate.amount) : "—",
            r.estimate ? "৳" + r.estimate.hourlyRate?.toFixed(2) + "/hour" : "Check your pay setup",
          ],
        ]}
      />
      <MonthReport days={r.days} month={c.month}/>
      {state.approval && (
        <p className="message info">Approved by {state.approval.byName} · This month is locked.</p>
      )}
      <div className="split">
        <f.Form
          id="day-editor"
          className="panel stack"
          method="post"
          onKeyDown={(event) => {
            if (!locked && event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              event.currentTarget.querySelector<HTMLButtonElement>("[value=submit]")?.click();
            }
          }}
        >
          <div className="bar">
            <h2>Daily work report</h2>
            <Chip value={current?.status ?? "New"} />
          </div>
          <input type="hidden" name="revision" value={state.revision} />
          <label>
            Work date
            <input
              type="date"
              name="date"
              max={c.today}
              value={date}
              onChange={(event) => {
                if (event.target.value) jump(event.target.value);
              }}
            />
          </label>
          <div className="row">
            {[c.today, yesterday].map((d, i) => (
              <button key={d} type="button" className="btn" onClick={() => jump(d)}>
                {i ? "Yesterday" : "Today"}
              </button>
            ))}
          </div>
          {current?.returned && (
            <p className="message warn">
              {current.returned.byName} · {current.returned.note}
            </p>
          )}
          <label>
            What did you work on?
            <small>Summarize progress and blockers. Drafts stay private. Submitting shares this note with payroll reviewers.</small>
            <textarea
              name="note"
              maxLength={2000}
              value={note}
              disabled={locked || busy}
              onChange={(ev) => {
                setNote(ev.target.value);
                setDirty(true);
              }}
            />
            <small>{note.length} / 2,000</small>
          </label>
          <label>
            Hours worked
            <input
              name="hours"
              disabled={locked || busy}
              placeholder="7:30 or 7.5"
              value={time}
              onChange={(ev) => {
                setTime(ev.target.value);
                setDirty(true);
              }}
            />
          </label>
          {!locked && (
            <>
              <div className="row time-presets">
                <button
                  type="button"
                  className="btn"
                  onClick={() => change(Math.max(0, (minutes ?? 0) - 15))}
                >
                  −15m
                </button>
                {[...new Set([240, 360, c.dailyMinutes])].map((v) => (
                  <button type="button" className="btn" key={v} onClick={() => change(v)}>
                    {hours(v)}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn"
                  onClick={() => change(Math.min(1440, (minutes ?? 0) + 15))}
                >
                  +15m
                </button>
              </div>
              {minutes !== null && minutes > 720 && (
                <p className="message warn">Over 12 hours. Check your total.</p>
              )}
              <div className="row">
                <button disabled={busy} className="btn primary" name="action" value="submit">
                  {current?.status === "submitted"
                    ? "Update submission"
                    : current?.status === "returned"
                      ? "Resubmit"
                      : "Submit day"}
                </button>
                {current?.status === "submitted" ? (
                  <button className="btn" disabled={busy} name="action" value="withdraw">
                    Withdraw
                  </button>
                ) : (
                  <>
                    <button disabled={busy} className="btn" name="action" value="save">
                      {current?.status === "returned" ? "Save corrections" : "Save draft"}
                    </button>
                    {current && (
                      <button
                        name="action"
                        value="delete"
                        className="btn"
                        disabled={busy}
                        onClick={(event) => {
                          if (!confirm("Delete this entry?")) event.preventDefault();
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          )}
          {locked && (
            <small>
              {r.canEdit
                ? "Ask a partner to return a submitted day for corrections."
                : "This month is locked."}
            </small>
          )}
          {dirty && <small>Unsaved changes</small>}
          <Feedback answer={f.data} pending={busy} />
          {current?.status==="submitted"&&current.submittedAt&&<p role="status" className="message success">Report submitted · {hours(current.minutes)} · <LocalTime value={current.submittedAt} withTime/></p>}
          {blocker.state === "blocked" && (
            <div className="message warn stack">
              Save or discard your changes before leaving.
              <div className="row">
                <button type="button" className="btn" onClick={blocker.reset}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setDirty(false);
                    blocker.proceed();
                  }}
                >
                  Discard
                </button>
              </div>
            </div>
          )}
        </f.Form>
        <div className="stack">
          <MonthGrid
            cal={c}
            selected={date}
            onPick={pick}
            days={r.days}
            from={e.from}
            through={e.through}
          />
          {t.missingDays.length > 0 && (
            <details className="panel">
              <summary>{t.missingDays.length} missing working days</summary>
              <div className="row">
                {t.missingDays.map((d) => (
                  <button className="btn" key={d} onClick={() => pick(d)}>
                    {d}
                  </button>
                ))}
              </div>
            </details>
          )}
        </div>
      </div>
      <section className="panel stack">
        <h2>Daily history</h2>
        {!r.days.length && <p className="muted">Your saved entries will appear here.</p>}
        {r.days.map((d) => (
          <div className="section" key={d.date}>
            <div className="bar">
              <button className="btn" onClick={() => pick(d.date)}>
                {d.date}
              </button>
              <b>{hours(d.minutes)}</b>
              <Chip value={d.status} />
            </div>
            <p className="whitespace-pre-wrap pt-2">{d.note}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
