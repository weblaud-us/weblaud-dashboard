import { useEffect, useState } from "react";
import { Link, useFetcher, type LoaderFunctionArgs, type ActionFunctionArgs } from "react-router";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "~/components/ui/dialog";
import { read, send, field, segment, workspace, selected } from "~/lib/work.server";
import { hours, taka, type PayrollOverview, type PayrollRow, type RecordPayment } from "~/lib/work";
import { Heading, Stats, Feedback, Chip, type Answer } from "./shared";
import type { Route } from "./+types/payroll";

export async function loader({ request }: LoaderFunctionArgs) {
  const { base, user } = await workspace(request, true);
  return {
    base,
    ...(await read<PayrollOverview>(request, "/payroll" + selected(request))),
    canPost: user.isActive && user.role === "admin",
  };
}
export async function action({ request }: ActionFunctionArgs) {
  const f = await request.formData(),
    act = field(f, "action");
  if (act === "person")
    return send(request, "POST", "/finance/people", {
      name: field(f, "name"),
      kind: field(f, "kind"),
    });
  if (act === "undo")
    return send(request, "POST", "/payroll/payments/" + segment(field(f, "paymentId")) + "/undo", {
      reason: field(f, "reason"),
    });
  if (act !== "pay" || !f.has("confirm"))
    return { ok: false, error: "Confirm the recipient and completed transfer." };
  const body: RecordPayment = {
    requestId: field(f, "requestId"),
    revision: Number(field(f, "revision")),
    calculationRevision: field(f, "calculationRevision"),
    paidOn: field(f, "paidOn"),
    financePerson: field(f, "person"),
    expectedRate: Number(field(f, "rate")),
    expectedAmount: Number(field(f, "amount")),
    adjustment: Number(field(f, "adjustment")),
    adjustmentReason: field(f, "reason"),
    note: field(f, "note"),
  };
  if (f.has("override")) body.rate = body.expectedRate;
  return send(
    request,
    "POST",
    "/payroll/" + segment(field(f, "user")) + "/months/" + segment(field(f, "month")) + "/pay",
    body,
  );
}

function Pay({ r, overview }: { r: PayrollRow; overview: PayrollOverview }) {
  const f = useFetcher<Answer>(),
    add = useFetcher<Answer>(),
    busy = f.state !== "idle",
    paid = r.payment;
  const [open, setOpen] = useState(false),
    [requestId, id] = useState(""),
    [delta, setDelta] = useState("0"),
    [override, setOverride] = useState(!overview.financeRate);
  const total = (r.computedAmount ?? 0) + Number(delta);
  const c = r.calendar,
    u = r.user;
  const [person, setPerson] = useState(r.suggestedPerson ?? "");
  useEffect(() => {
    if (add.data?.ok && add.data.saved) setPerson((add.data.saved as { _id: string })._id);
  }, [add.data]);
  useEffect(() => {
    if (f.data?.ok && !busy) setOpen(false);
  }, [busy, f.data]);
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          if (v) id(crypto.randomUUID());
          setOpen(v);
        }
      }}
    >
      <DialogTrigger asChild>
        <button className={"btn " + (paid ? "" : "primary")}>
          {paid ? "Undo payment" : "Record payment"}
        </button>
      </DialogTrigger>
      <DialogContent className="work max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>
          {u.firstName} {u.lastName} · {c.month}
        </DialogTitle>
        <DialogDescription>
          {paid
            ? "This reverses the ledger entry. It does not send or recover funds."
            : "Record an already completed transfer. No money will be sent."}
        </DialogDescription>
        {paid ? (
          <f.Form method="post" className="stack">
            <input type="hidden" name="paymentId" value={paid.paymentId} />
            <h2>
              {taka(paid.amount)} paid on {paid.paidOn}
            </h2>
            <label>
              Reason for reversal
              <textarea name="reason" required maxLength={300} />
            </label>
            <Feedback pending={busy} answer={f.data} />
            <button disabled={busy} className="btn" name="action" value="undo">
              Confirm reversal
            </button>
          </f.Form>
        ) : (
          <>
            <div className="stack">
              <div className="bar">
                <span>
                  Basic {taka(r.salary!.basic)} · Rent {taka(r.salary!.houseRent)} · Other{" "}
                  {taka(r.salary!.otherBenefits)}
                </span>
                <b>{taka(r.salary!.gross)}</b>
              </div>
              {r.employmentType === "remote" && (
                <small>
                  {hours(r.approvedMinutes!)} approved / {c.workingDays} days ×{" "}
                  {hours(c.dailyMinutes)} · ৳{r.hourlyRate?.toFixed(2)}/h
                </small>
              )}
              <div className="bar">
                Calculated pay <b>{taka(r.computedAmount!)}</b>
              </div>
              {r.eligibility.partial && (
                <p className="message warn">
                  Partial period · {r.eligibility.from} to {r.eligibility.through}. Check whether an
                  adjustment is needed.
                </p>
              )}
            </div>
            <details>
              <summary>Add Finance person</summary>
              <add.Form method="post" className="stack">
                <label>
                  Name
                  <input name="name" required maxLength={80} />
                </label>
                <label>
                  Kind
                  <select name="kind">
                    <option value="worker">Worker</option>
                    <option value="partner">Partner</option>
                  </select>
                </label>
                <button
                  className="btn"
                  disabled={add.state !== "idle"}
                  name="action"
                  value="person"
                >
                  Create person
                </button>
                <Feedback pending={add.state !== "idle"} answer={add.data} />
              </add.Form>
            </details>
            <f.Form className="stack" method="post" onChange={() => id(crypto.randomUUID())}>
              {Object.entries({
                user: u._id,
                month: c.month,
                revision: r.revision,
                calculationRevision: r.calculationRevision,
                amount: total,
                requestId,
              }).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
              <label>
                Pay to
                <select
                  name="person"
                  required
                  value={person}
                  onChange={(e) => setPerson(e.target.value)}
                >
                  <option value="">Choose a Finance person</option>
                  {overview.people
                    .filter((p) => p.active)
                    .map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} · {p.kind}
                      </option>
                    ))}
                </select>
              </label>
              <div className="pair">
                <label>
                  Paid on
                  <input
                    name="paidOn"
                    type="date"
                    required
                    defaultValue={c.today}
                    min={c.month + "-01"}
                    max={c.today}
                  />
                </label>
                <label>
                  Adjustment (BDT)
                  <input
                    name="adjustment"
                    type="number"
                    step="1"
                    value={delta}
                    onChange={(e) => setDelta(e.target.value)}
                  />
                </label>
              </div>
              {Number(delta) !== 0 && (
                <label>
                  Adjustment reason
                  <input required name="reason" maxLength={300} />
                </label>
              )}
              <label className="check">
                <input
                  type="checkbox"
                  name="override"
                  checked={override}
                  onChange={() => setOverride(!override)}
                />
                Override default exchange rate
              </label>
              <label>
                BDT per USD
                <input
                  key={String(override)}
                  readOnly={!override}
                  type="number"
                  name="rate"
                  min="1"
                  max="10000"
                  step="0.0001"
                  required
                  defaultValue={overview.financeRate ?? ""}
                />
              </label>
              <label>
                Note
                <input name="note" maxLength={500} />
              </label>
              <h2>Total · {taka(total)}</h2>
              <label className="check">
                <input type="checkbox" name="confirm" required />I verified the recipient and
                payment. Add a payout on the paid date.
              </label>
              <Feedback pending={busy} answer={f.data} />
              <button
                className="btn primary"
                disabled={busy || total <= 0}
                name="action"
                value="pay"
              >
                Record payment · {taka(total)}
              </button>
            </f.Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
export default function Payroll({ loaderData: o }: Route.ComponentProps) {
  const t = o.totals;
  return (
    <div className="stack">
      <Heading title="Payroll" calendar={o.calendar}>
        <Link to={o.base + "/payroll/settings"}>Work calendar</Link>
      </Heading>
      <Stats
        items={[
          ["Total due", taka(t.due), "Excludes unapproved estimates"],
          ["Paid", taka(t.paid), t.paidPeople + " people"],
          ["Remaining", taka(t.remaining)],
          ["Ready", t.ready, t.blocked + " blocked"],
        ]}
      />
      {o.canPost && !o.posting && <p className="message warn">Payment recording is paused.</p>}
      {!o.canPost && <p className="muted">Only partner admins can record or reverse payments.</p>}
      <section className="panel stack">
        <h2>Salary register</h2>
        {!o.rows.length && <p className="muted">No employment records for this month.</p>}
        {o.rows.map((r) => (
          <div className="section stack" id={"record-"+r.user._id} key={r.user._id}>
            <div className="bar">
              <div>
                <h2>
                  {r.user.firstName} {r.user.lastName}
                </h2>
                <small>
                  {r.employmentType} · {r.salary ? "Gross " + taka(r.salary.gross) : "No salary"}{" "}
                  {r.eligibility.partial && " · Partial period"}
                </small>
              </div>
              <div>
                <Chip value={r.blocker ?? "ready"} />
                <p>
                  {r.employmentType === "remote"
                    ? hours(r.approvedMinutes ?? r.submittedMinutes ?? 0) +
                      " / " +
                      hours(r.calendar.expectedMinutes)
                    : "Fixed salary"}
                </p>
              </div>
              <div>
                <small>
                  {r.payment ? "Paid" : r.blocker === "not-approved" ? "Estimate" : "Calculated"}
                </small>
                <h2>
                  {r.computedAmount === null ? "—" : taka(r.payment?.amount ?? r.computedAmount)}
                </h2>
              </div>
              {r.payment && (
                <Link to={o.base + "/finance/transactions/" + r.payment.entryId}>
                  View in Finance
                </Link>
              )}
              {r.blocker === "not-approved" && (
                <Link to={o.base + "/team-hours/" + r.user._id + "?month=" + o.month}>Review</Link>
              )}
              {!r.isSelf && o.canPost && o.posting && (r.payment || !r.blocker) && (
                <Pay key={r.calculationRevision} r={r} overview={o} />
              )}
            </div>
            {r.isSelf && o.canPost && <small>Another partner admin must handle your payment.</small>}
            {r.inputsChanged && <small>Using frozen figures from this period.</small>}
            {r.reversals.map((v) => (
              <small key={v.paymentId}>
                Reversed {taka(v.amount)} · {v.voidedByName} · {v.voidReason}
              </small>
            ))}
          </div>
        ))}
      </section>
    </div>
  );
}
