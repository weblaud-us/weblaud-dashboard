import { TodayPreview } from "~/components/dashboard/today";
import { Link, type LoaderFunctionArgs } from "react-router";
import { read, context, baseFor } from "~/lib/work.server";
import { monthName, taka, hours, type MyPay } from "~/lib/work";
import { Heading, Chip } from "./shared";
import type { Route } from "./+types/payslips";
export async function loader({ request }: LoaderFunctionArgs) {
  const [pay, work] = await Promise.all([read<MyPay>(request, "/payroll/me"), context(request)]);
  return { pay, work, base: baseFor(request) };
}
export default function MyPayPage({ loaderData: { pay, work, base } }: Route.ComponentProps) {
  const s = pay.salary;
  return (
    <div className="stack">
      <Heading title="My pay">{pay.employmentType && <Chip value={pay.employmentType} />}</Heading>
      <TodayPreview />
      <section className="panel stack">
        <small>Monthly package · {monthName(pay.current.month)}</small>
        {s ? (
          <>
            <strong className="text-2xl">{taka(s.gross)}</strong>
            <div className="flex h-3 rounded-full overflow-hidden">
              {[s.basic, s.houseRent, s.otherBenefits].map((n, i) => (
                <span
                  key={i}
                  style={{ flex: n, background: ["#258afa", "#57c7a0", "#d3a455"][i] }}
                />
              ))}
            </div>
            <div className="bar">
              <span>Basic · {taka(s.basic)}</span>
              <span>House rent · {taka(s.houseRent)}</span>
              <span>Other benefits · {taka(s.otherBenefits)}</span>
            </div>
            {pay.current.estimate && pay.employmentType === "remote" && (
              <p className="message info">
                Estimated pay {taka(pay.current.estimate.amount)} · ৳
                {pay.current.estimate.hourlyRate?.toFixed(2)}/h
              </p>
            )}
          </>
        ) : (
          <p>No current salary package. Contact an admin if you need help with setup.</p>
        )}
      </section>
      <section className="panel stack">
        <h2>Payslips</h2>
        {!pay.payslips.length && <p className="muted">No payments recorded yet.</p>}
        {pay.payslips.map((p) => (
          <Link className="bar section" key={p.month} to={base + "/payslips/" + p.month}>
            <b>{monthName(p.month)}</b>
            <small>
              {p.paidOn} · {p.approvedMinutes === null ? "Fixed" : hours(p.approvedMinutes)} · Base{" "}
              {taka(p.computedAmount)}{" "}
              {p.adjustment ? " · " + taka(p.adjustment) + " " + p.adjustmentReason : ""}
            </small>
            <b>{taka(p.amount)} →</b>
          </Link>
        ))}
      </section>
      {!!work.remoteMonths.length && (
        <details className="panel">
          <summary>Timesheet history</summary>
          <div className="row">
            {[...work.remoteMonths].reverse().map((m) => (
              <Link key={m} to={base + "/timesheet?month=" + m}>
                {monthName(m)}
              </Link>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
