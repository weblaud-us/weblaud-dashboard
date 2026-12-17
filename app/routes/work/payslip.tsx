import { Download, Printer } from "lucide-react";
import { DownloadLink } from "~/components/portal/download-link";
import logo from "~/assets/weblaud-logo.svg";
import "./payslip.css";
import { Link, type LoaderFunctionArgs } from "react-router";
import { read, segment, baseFor } from "~/lib/work.server";
import { monthName, taka, hours, type Payslip } from "~/lib/work";
import type { Route } from "./+types/payslip";
export async function loader({ request, params }: LoaderFunctionArgs) {
  return {
    ...(await read<{ payslip: Payslip }>(request, "/payroll/me/" + segment(params.month))),
    base: baseFor(request),
  };
}
export default function Slip({ loaderData: { payslip: p, base } }: Route.ComponentProps) {
  const period = monthName(p.month);
  const paidOn = new Date(p.paidOn + "T00:00:00Z").toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return (
    <div className="pay-sheet">
      <div className="bar no-print">
        <Link to={base + "/payslips"}>← My pay</Link>
        <div className="row">
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={16} aria-hidden /> Print payslip
          </button>
          <DownloadLink
            className="btn primary"
            href={`${base}/payslips/${p.month}/pdf`}
            filename={`WebLaud-Payslip-${p.month}.pdf`}
          >
            <Download size={16} aria-hidden /> Download PDF
          </DownloadLink>
        </div>
      </div>
      <article className="pay-paper">
        <div className="pay-mast">
          <img src={logo} width={146} height={31} alt="WebLaud" />
          <span>Employee payroll</span>
        </div>
        <div className="pay-title">
          <div>
            <h1>Payslip</h1>
            <p>{period}</p>
          </div>
          <div className="pay-amount">
            <span>Total paid</span>
            <strong>
              {taka(p.amount)} <span>BDT</span>
            </strong>
          </div>
        </div>
        <Details
          title="Employee"
          index="01"
          rows={[
            ["Name", p.userName],
            ["Work arrangement", p.employmentType === "remote" ? "Remote" : "Onsite"],
            ["Paid on", paidOn],
          ]}
        />
        <Details
          title="Monthly package"
          index="02"
          rows={[
            ["Basic salary", taka(p.salary.basic)],
            ["House rent", taka(p.salary.houseRent)],
            ["Other benefits", taka(p.salary.otherBenefits)],
            ["Monthly gross", taka(p.salary.gross)],
          ]}
        />
        <Details
          title="Payment breakdown"
          index="03"
          rows={[
            ...(p.approvedMinutes === null
              ? []
              : [
                  [
                    "Approved / expected",
                    hours(p.approvedMinutes) + " / " + hours(p.expectedMinutes),
                  ],
                  ...(p.hourlyRate == null ? [] : [["Hourly rate", "৳" + p.hourlyRate.toFixed(2)]]),
                ]),
            ["Calculated pay", taka(p.computedAmount)],
            ["Adjustment", taka(p.adjustment)],
            ...(p.adjustmentReason ? [["Adjustment reason", p.adjustmentReason]] : []),
            ["Total paid", taka(p.amount)],
          ]}
        />
        <div className="pay-footer">
          <span>WebLaud LLC &nbsp; / &nbsp; weblaud.com</span>
          <span>Confidential</span>
        </div>
      </article>
    </div>
  );
}

function Details({ title, index, rows }: { title: string; index: string; rows: string[][] }) {
  return (
    <section>
      <h2>
        <span aria-hidden>{index}</span>
        {title}
      </h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
