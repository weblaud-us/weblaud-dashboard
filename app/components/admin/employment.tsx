import { useState } from "react";
import { useFetcher } from "react-router";
import type { PortalUser } from "~/lib/types";
import { taka, type Profile, type EmploymentResult } from "~/lib/work";
import { Feedback, type Answer } from "~/routes/work/shared";
import "~/routes/work/work.css";
export function EmploymentPanel({
  profile: p,
  person,
  canGrant,
  today,
}: {
  profile: Profile | null;
  person: PortalUser;
  canGrant: boolean;
  today: string;
}) {
  const f = useFetcher<Answer>(),
    partner = useFetcher<Answer>();
  const month = today.slice(0, 7),
    latest = p?.terms[0],
    salary = latest?.salary;
  const [terms, setTerms] = useState(!p),
    [pkg, setPkg] = useState(!!salary || !p),
    [start, setStart] = useState(p?.startDate ?? today);
  const [amounts, setAmounts] = useState([
    salary?.basic ?? 0,
    salary?.houseRent ?? 0,
    salary?.otherBenefits ?? 0,
  ]);
  const [preview, setPreview] = useState(false);
  const result = f.data?.saved as EmploymentResult | undefined;
  return (
    <div className="work mb-6">
      <section className="panel stack">
        <h2>Employment & pay</h2>
        <f.Form method="post" className="stack" onChange={() => setPreview(false)}>
          <input name="revision" type="hidden" value={p?.revision ?? 0} />
          <div className="pair">
            <label>
              Start date
              <input
                name="startDate"
                required
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Last day, if leaving
              <input name="endDate" type="date" min={start} defaultValue={p?.endDate ?? ""} />
            </label>
          </div>
          <label>
            First unpaid salary month
            <input
              name="firstPayrollMonth"
              type="month"
              required
              key={start}
              defaultValue={p?.firstPayrollMonth ?? start.slice(0, 7)}
            />
          </label>
          {p ? (
            <label className="check">
              <input
                type="checkbox"
                name="terms"
                checked={terms}
                onChange={() => setTerms(!terms)}
              />
              Set new employment terms
            </label>
          ) : (
            <input type="hidden" name="terms" value="1" />
          )}
          {terms && (
            <>
              <div className="pair">
                <label>
                  Employment type
                  <select name="employmentType" defaultValue={latest?.employmentType ?? "remote"}>
                    <option value="remote">Remote</option>
                    <option value="onsite">Onsite</option>
                  </select>
                </label>
                <label>
                  Effective month
                  <input
                    name="effectiveMonth"
                    type="month"
                    required
                    key={start}
                    defaultValue={p ? month : start.slice(0, 7)}
                  />
                </label>
              </div>
              <label className="check">
                <input type="checkbox" name="package" checked={pkg} onChange={() => setPkg(!pkg)} />
                Include salary package
              </label>
              {pkg && (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {["basic", "houseRent", "otherBenefits"].map((k, i) => (
                      <label key={k}>
                        {["Basic", "House rent", "Other benefits"][i]}
                        <input
                          name={k}
                          type="number"
                          min="0"
                          max="10000000"
                          required
                          value={amounts[i]}
                          onChange={(e) =>
                            setAmounts(
                              amounts.map((v, j) => (j === i ? Number(e.target.value) : v)),
                            )
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <b>Gross · {taka(amounts.reduce((a, b) => a + b, 0))}</b>
                </>
              )}
            </>
          )}
          {f.formData?.get("action") === "preview" ? (
            <p role="status">Checking affected months…</p>
          ) : (
            <Feedback pending={f.state !== "idle"} answer={f.data?.ok ? undefined : f.data} />
          )}
          {preview && result && (
            <p className="message info">
              Preview only. Affected months · {result.affectedMonths.join(", ") || "None"}. Locked ·{" "}
              {result.lockedMonths.join(", ") || "None"}
            </p>
          )}
          <div className="row">
            <button
              name="action"
              value="preview"
              className="btn"
              disabled={f.state !== "idle"}
              onClick={() => setPreview(true)}
            >
              Preview changes
            </button>
            <button
              className="btn primary"
              name="action"
              value="save"
              disabled={!preview || !result || f.state !== "idle"}
            >
              Save employment
            </button>
          </div>
        </f.Form>
        {p?.terms.map((t) => (
          <div className="section" key={t.revision}>
            From {t.effectiveMonth} · {t.employmentType} ·{" "}
            {t.salary ? taka(t.salary.gross) : "No package"} · {t.setByName}
          </div>
        ))}
        <div className="section stack">
          <b>{person.isPartner ? "Partner" : "No partner access"}</b>
          <small>
            Partners can view Finance and published reports and review team hours. Only partner
            admins can edit Finance, publish reports or record and reverse payroll payments.
          </small>
          {canGrant && person.isActive && (
            <partner.Form
              method="post"
              onSubmit={(e) => {
                if (
                  !confirm(
                    (person.isPartner ? "Revoke" : "Grant") +
                      " partner access for " +
                      person.firstName +
                      "?",
                  )
                )
                  e.preventDefault();
              }}
            >
              <input name="grant" type="hidden" value={String(!person.isPartner)} />
              <button
                name="action"
                value="partner"
                className="btn"
                disabled={partner.state !== "idle"}
              >
                {person.isPartner ? "Revoke" : "Grant"} partner access
              </button>
            </partner.Form>
          )}
          <Feedback pending={partner.state !== "idle"} answer={partner.data} />
        </div>
      </section>
    </div>
  );
}
