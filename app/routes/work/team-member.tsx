import { MonthReport } from "~/components/portal/month-report";
import { Link, useFetcher, type LoaderFunctionArgs, type ActionFunctionArgs } from "react-router";
import { useState } from "react";
import { read, selected, baseFor, field, segment, send, workspace } from "~/lib/work.server";
import { hours, taka, type Review } from "~/lib/work";
import { Heading, MonthGrid, Chip, Stats, Feedback, type Answer } from "./shared";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "~/components/ui/dialog";
import type { Route } from "./+types/team-member";
export async function loader({ request, params }: LoaderFunctionArgs) {
  await workspace(request, true);
  return {
    base: baseFor(request),
    ...(await read<Review>(
      request,
      "/timesheets/team/" + segment(params.userId) + selected(request),
    )),
  };
}
export async function action({ request, params }: ActionFunctionArgs) {
  const f = await request.formData(),
    path = "/timesheets/team/" + segment(params.userId),
    revision = Number(field(f, "revision")),
    act = field(f, "action");
  if (act === "return")
    return send(request, "POST", path + "/days/" + segment(field(f, "date")) + "/return", {
      revision,
      note: field(f, "note"),
    });
  if (!["approve", "reopen"].includes(act)) throw new Response(null, { status: 400 });
  return send(request, "POST", path + "/months/" + segment(field(f, "month")) + "/" + act, {
    revision,
    ...(act === "approve"
      ? {
          calculationRevision: field(f, "calculationRevision"),
          acknowledgeExclusions: f.has("ack"),
        }
      : { reason: field(f, "reason") }),
  });
}
export default function Member({ loaderData: r }: Route.ComponentProps) {
  const [date, pick] = useState(""),
    f = useFetcher<Answer>(),
    busy = f.state !== "idle";
  const c = r.calendar,
    s = r.state,
    inputs = (
      <>
        <input type="hidden" name="month" value={c.month} />
        <input type="hidden" name="revision" value={s.revision} />
      </>
    );
  return (
    <div className="stack">
      <Link to={r.base + "/team-hours?month=" + c.month}>← Team hours</Link>
      <Heading title={r.member.firstName + " " + r.member.lastName} calendar={c} />
      <Stats
        items={[
          ["Submitted", hours(r.totals.submittedMinutes)],
          ["Expected", hours(c.expectedMinutes)],
          ["Excluded dates", r.exclusions.length],
          ["Calculated base", r.computedAmount === null ? "—" : taka(r.computedAmount)],
        ]}
      />
      <MonthReport days={r.days} month={c.month}/>
      {s.inputsChanged && (
        <p className="message warn">
          Terms or calendar changed since approval. Reopen to recalculate an unpaid month.
        </p>
      )}
      <Feedback answer={f.data} pending={busy} />
      <div className="split">
        <MonthGrid
          cal={c}
          days={r.days}
          from={r.eligibility.from}
          through={r.eligibility.through}
          selected={date}
          onPick={pick}
        />
        <div className="stack">
          <section className="panel stack">
            <div className="bar">
              <h2>Work entries</h2>
              {date && (
                <button className="btn" onClick={() => pick("")}>
                  Show all
                </button>
              )}
            </div>
            {!r.days.some((d) => !date || d.date === date) && <small>No entries here.</small>}
            {r.days
              .filter((d) => !date || d.date === date)
              .map((d) => (
                <div key={d.date} className="section stack">
                  <div className="bar">
                    <b>{d.date}</b>
                    <Chip value={d.status} />
                  </div>
                  {d.status !== "draft" && (
                    <>
                      <small>
                        {hours(d.minutes)} {d.late && " · Late"}
                      </small>
                      <p className="whitespace-pre-wrap">{d.note}</p>
                      {d.returned && <small>Returned · {d.returned.note}</small>}
                    </>
                  )}
                  {d.status === "submitted" && !r.isSelf && !s.approval && (
                    <details>
                      <summary>Return for correction</summary>
                      <f.Form className="stack" method="post">
                        {inputs}
                        <input type="hidden" name="date" value={d.date} />
                        <label>
                          Correction needed
                          <textarea required maxLength={500} name="note" />
                        </label>
                        <button className="btn" name="action" value="return" disabled={busy}>
                          Return day
                        </button>
                      </f.Form>
                    </details>
                  )}
                </div>
              ))}
          </section>
          <section className="panel stack">
            <h2>Timeline</h2>
            {s.events.map((e, i) => (
              <p key={i}>
                {e.byName} · {e.kind.replaceAll("_", " ")} · {e.at.slice(0, 10)} {e.reason}
              </p>
            ))}
          </section>
        </div>
      </div>
      <div className="sticky-actions bar">
        <Chip value={s.payment ? "paid" : s.status} />
        {r.canApprove ? (
          <Dialog key={s.calculationRevision}>
            <DialogTrigger asChild>
              <button className="btn primary">Approve · {hours(r.totals.submittedMinutes)}</button>
            </DialogTrigger>
            <DialogContent className="work max-h-[85vh] overflow-y-auto">
              <DialogTitle>Approve {c.month}</DialogTitle>
              <DialogDescription>
                Only submitted hours will count. All dates in this month will lock.
              </DialogDescription>
              <f.Form method="post" className="stack">
                {inputs}
                <input type="hidden" name="calculationRevision" value={s.calculationRevision} />
                <h2>
                  {hours(r.totals.submittedMinutes)} · {taka(r.computedAmount ?? 0)}
                </h2>
                {r.exclusions.length > 0 && (
                  <>
                    <p>{r.exclusions.map((e) => e.date + " (" + e.status + ")").join(", ")}</p>
                    <label className="check">
                      <input type="checkbox" required name="ack" />I confirm these exclusions.
                    </label>
                  </>
                )}
                <Feedback pending={busy} answer={f.data} />
                <button name="action" value="approve" disabled={busy} className="btn primary">
                  Confirm approval
                </button>
              </f.Form>
            </DialogContent>
          </Dialog>
        ) : r.canReopen ? (
          <f.Form method="post" className="row">
            {inputs}
            <label>
              Reason to reopen
              <input required name="reason" maxLength={300} />
            </label>
            <button className="btn" disabled={busy} name="action" value="reopen">
              Reopen
            </button>
          </f.Form>
        ) : (
          <span>
            {r.isSelf
              ? "Another partner must review your work."
              : s.payment
                ? "Undo the payment before reopening."
                : r.approveBlocked?.replaceAll("-", " ")}
          </span>
        )}
      </div>
    </div>
  );
}
