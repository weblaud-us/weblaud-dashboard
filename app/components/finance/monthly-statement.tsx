import type { ReactNode } from "react";
import {
  formatAmount,
  formatBdt,
  formatMonth,
  formatUsd,
  formatWhen,
  TYPE_LABEL,
} from "~/lib/finance";
import type { Flows, Money, PersonBalance } from "~/lib/finance";
import { previousMonth, type ReportDetail } from "~/lib/finance-reports";
import { MoneyText } from "./shared";

const movements: [keyof Flows, string][] = [
  ["clientIncome", "Client payments"],
  ["expenses", "Expenses"],
  ["payouts", "Payments for work"],
  ["operating", "Operating result"],
  ["contributions", "Partner contributions"],
  ["revenue", "Funds in, including contributions"],
  ["net", "Net fund after expenses"],
  ["withdrawals", "Profit withdrawals"],
  ["takenOut", "Total taken out"],
  ["reimbursements", "Paid back"],
];

const peopleColumns = [
  ["contributed", "Contributed"],
  ["paidForCompany", "Expenses covered"],
  ["paidBack", "Reimbursed"],
  ["paidForWork", "Paid for work"],
  ["withdrawn", "Profit withdrawn"],
  ["owed", "Closing amount owed"],
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border bg-card shadow-surface">
      <h3 className="border-b px-4 py-4 font-semibold sm:px-5">{title}</h3>
      {children}
    </section>
  );
}

function Comparison({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: [string, string];
  rows: [string, Money, Money][];
}) {
  return (
    <Section title={title}>
      <table aria-label={title} className="w-full table-fixed text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-[34%] py-3 pl-4 text-left font-medium sm:pl-5">
              Item
            </th>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className="py-3 pr-3 text-right font-medium last:pr-4 sm:last:pr-5"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y border-t">
          {rows.map(([label, first, second]) => (
            <tr key={label}>
              <th scope="row" className="py-3 pl-4 pr-1 text-left font-medium sm:pl-5">
                {label}
              </th>
              <td className="py-3 pr-3 text-right">
                <MoneyText exact stacked value={first} />
              </td>
              <td className="py-3 pr-4 text-right sm:pr-5">
                <MoneyText exact stacked value={second} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

function Distributions({ people }: { people: PersonBalance[] }) {
  const active = people.filter((person) =>
    peopleColumns.some(([key]) => person[key].bdt || person[key].usd),
  );
  return (
    <Section title="Contributions, payments and balances">
      {active.length ? (
        <table
          className="block w-full text-sm @[930px]:table"
          aria-label="Contributions, payments and balances"
        >
          <thead className="hidden text-xs text-muted-foreground @[930px]:table-header-group">
            <tr>
              <th scope="col" className="py-3 pl-5 text-left font-medium">
                Person
              </th>
              {peopleColumns.map(([key, label]) => (
                <th scope="col" key={key} className="px-2 py-3 text-right font-medium last:pr-5">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="block divide-y @[930px]:table-row-group">
            {active.map((person) => (
              <tr
                key={person._id}
                className="grid grid-cols-2 gap-3 p-4 @[560px]:grid-cols-3 @[930px]:table-row @[930px]:border-t"
              >
                <th
                  scope="row"
                  className="col-span-full text-left font-semibold @[930px]:py-3 @[930px]:pl-5"
                >
                  {person.name}
                </th>
                {peopleColumns.map(([key, label]) => (
                  <td
                    key={key}
                    className="min-w-0 @[930px]:px-2 @[930px]:py-3 @[930px]:text-right @[930px]:last:pr-5"
                  >
                    <span className="mb-1 block text-xs text-muted-foreground @[930px]:hidden">
                      {label}
                    </span>
                    <MoneyText exact stacked value={person[key]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="p-4 text-sm text-muted-foreground">
          No payments, contributions or balances for people this month.
        </p>
      )}
    </Section>
  );
}

export function MonthlyStatement({ detail }: { detail: ReportDetail }) {
  const { month, opening, previous, report, entries, obligations } = detail;
  const { flows, now, categories } = report;
  const highlights: [string, Money][] = [
    ["Operating result", flows.operating],
    ["Net fund", flows.net],
    ["Available balance at close", now.balance],
  ];
  return (
    <div className="grid min-w-0 gap-5 text-sm [overflow-wrap:anywhere]">
      <dl className="grid gap-4 rounded-xl border bg-card px-4 py-5 shadow-surface sm:px-5 @[630px]:grid-cols-3">
        {highlights.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-2 tabular-nums">
              <span className="block text-xl font-semibold tracking-tight sm:text-2xl">
                {formatBdt(value.bdt, { exact: true })}
              </span>
              <span className="text-muted-foreground">{formatUsd(value.usd)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="max-w-3xl leading-relaxed text-muted-foreground">
        Operating result is client payments less expenses and payments for work. Net fund includes
        contributions and deducts expenses. Payments for work and profit withdrawals reduce the
        available balance.
      </p>
      <div className="grid min-w-0 items-start gap-5 @[900px]:grid-cols-[1.15fr_1fr]">
        <Comparison
          title="Monthly activity"
          columns={[
            formatMonth(previousMonth(month), { short: true }),
            formatMonth(month, { short: true }),
          ]}
          rows={movements.map(([key, label]) => [label, previous[key], flows[key]])}
        />
        <div className="grid min-w-0 gap-5">
          <Comparison
            title="Balances"
            columns={["Opening", "Closing"]}
            rows={[
              ["Available balance", opening.balance, now.balance],
              ["Owed to people", opening.owed, now.owed],
              ["Expected cash in hand", opening.cash, now.cash],
            ]}
          />
          <Section title="Expenses by category">
            {categories.length ? (
              <table className="w-full text-sm" aria-label="Expenses by category">
                <thead className="sr-only">
                  <tr>
                    <th>Category</th>
                    <th>Share</th>
                    <th>Expense amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {categories.map((row) => (
                    <tr key={row.category}>
                      <th scope="row" className="w-[45%] py-3 pl-4 text-left font-medium sm:pl-5">
                        {row.category}
                        <div className="mt-2 h-1.5 rounded-full bg-muted" aria-hidden="true">
                          <div
                            className="h-full rounded-full bg-report-cost"
                            style={{ width: `${row.share * 100}%` }}
                          />
                        </div>
                      </th>
                      <td className="px-2 text-right text-xs tabular-nums text-muted-foreground">
                        {(row.share * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 pr-4 text-right sm:pr-5">
                        <MoneyText exact stacked value={row.total} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t">
                  <tr>
                    <th scope="row" colSpan={2} className="py-3 pl-4 text-left font-medium sm:pl-5">
                      Paid directly by the company
                    </th>
                    <td className="py-3 pr-4 text-right sm:pr-5">
                      <MoneyText exact stacked value={report.paidByCompany} />
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <p className="p-4 text-muted-foreground">No expenses this month.</p>
            )}
          </Section>
        </div>
      </div>
      <Distributions people={report.people} />
      {obligations.length > 0 && (
        <Section title="Obligations">
          <p className="px-4 pt-4 text-muted-foreground sm:px-5">
            Only recorded transactions affect the totals.
          </p>
          <ul className="divide-y">
            {obligations.map((item, index) => (
              <li
                key={index}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"
              >
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="mt-1 capitalize text-muted-foreground">
                    {item.status.replace(/[-_]/g, " ")}
                  </p>
                </div>
                <span className="tabular-nums">
                  {item.currency === "USD"
                    ? formatUsd(item.amount)
                    : formatBdt(item.amount, { exact: true })}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <details className="min-w-0 rounded-xl border bg-card shadow-surface">
        <summary className="cursor-pointer px-4 py-4 font-semibold sm:px-5">
          Transaction appendix ({entries.length})
        </summary>
        {entries.length ? (
          <ol className="divide-y border-t">
            {entries.map((entry) => (
              <li
                key={entry._id}
                className="grid items-center gap-2 px-4 py-4 sm:px-5 @[620px]:grid-cols-[9rem_1fr_auto]"
              >
                <div>
                  <p>{formatWhen(entry)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{TYPE_LABEL[entry.type]}</p>
                </div>
                <div>
                  <p className="font-medium">{entry.description}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[
                      entry.clientSource,
                      entry.category,
                      entry.person?.name || (entry.type === "expense" ? "WebLaud" : ""),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="tabular-nums @[620px]:text-right">
                  <p className="font-medium">{formatAmount(entry.amount, entry.currency)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {entry.currency === "USD"
                      ? formatBdt(entry.value.bdt, { exact: true })
                      : formatUsd(entry.value.usd)}{" "}
                    · {entry.rate} BDT/USD
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="border-t p-4 text-muted-foreground">No transactions this month.</p>
        )}
      </details>
    </div>
  );
}
