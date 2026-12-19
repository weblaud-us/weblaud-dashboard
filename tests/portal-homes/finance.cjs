// Self-contained fixtures. A fresh loopback server resets all simulated publications.
const money = (bdt) => ({ bdt, usd: bdt / 120 });
const person = { _id: "1".repeat(24), name: "Alex Morgan", kind: "partner", active: true };
const flows = {
  clientIncome: money(240000),
  expenses: money(12000),
  contributions: money(24000),
  payouts: money(36000),
  withdrawals: money(6000),
  reimbursements: money(2400),
  operating: money(192000),
  revenue: money(264000),
  net: money(252000),
  takenOut: money(42000),
};
const entries = [
  ["income", "Storefront redesign", 240000],
  ["expense", "Hosting and software", 12000],
  ["contribution", "Capital deposit", 24000],
  ["payout", "Illustration work", 36000],
  ["withdrawal", "Profit withdrawal", 6000],
  ["reimbursement", "Hosting reimbursement", 2400],
].map(([type, description, amount], index) => ({
  _id: String(index + 1).repeat(24),
  month: "2026-11",
  date: "2026-11-12",
  type,
  description,
  amount,
  value: money(amount),
  currency: "BDT",
  rate: 120,
  person: index ? person : null,
  clientSource: index ? null : "Sample client",
}));
const report = {
  entryCount: entries.length,
  reviewCount: 1,
  period: "all",
  years: ["2026"],
  undated: 1,
  flows,
  now: { ...flows, balance: money(210000), cash: money(219600), owed: money(9600) },
  people: [
    {
      ...person,
      contributed: flows.contributions,
      paidForCompany: flows.expenses,
      paidBack: flows.reimbursements,
      paidForWork: flows.payouts,
      withdrawn: flows.withdrawals,
      owed: money(9600),
      takenOut: flows.takenOut,
    },
  ],
  months: [{ month: "2026-11", ...flows }],
  categories: [{ category: "Software", total: flows.expenses, share: 1 }],
  paidByCompany: money(0),
};
const old = {
  month: "2026-10",
  version: 1,
  publishedAt: "2026-11-02T12:00:00Z",
  hasDraft: false,
  stale: false,
  blocked: 0,
};
const recent = {
  month: "2026-11",
  version: 0,
  publishedAt: null,
  hasDraft: true,
  stale: false,
  blocked: 0,
};
const blocked = { ...recent, month: "2026-09", blocked: 1, stale: true };
let notes = "";
let revision = 1;
const releases = ["Published October summary"];

module.exports = ({ path, url, req, res, partner, role, body, reply }) => {
  if (!partner) return reply(null, 403);
  const edit = role === "admin";
  if (path === "/finance/report") return reply(report);
  if (path === "/finance/settings")
    return reply({ defaultRate: 120, categories: ["Software"], people: [person] });
  if (path === "/finance/entries") return reply({ items: entries.slice(0, 5) });
  if (path === "/finance/reports") {
    const canEdit = edit && !url.searchParams.has("published");
    const items = [recent, old, blocked].filter((row) => canEdit || row.version > 0);
    return reply({ canEdit, items });
  }
  const row = [recent, old, blocked].find((item) => path.split("/")[3] === item.month);
  if (!row) return reply(null, 404);
  const write = req.method !== "GET";
  let isDraft = url.searchParams.get("draft") === "1";
  if ((write || isDraft) && !edit) return reply(null, 403);
  if (write) {
    const input = JSON.parse(body);
    if (path.endsWith("/revise")) row.hasDraft = true;
    else {
      if (input.revision !== String(revision)) return reply(null, 409);
      notes = input.commentary;
      if (path.endsWith("/publish")) {
        row.hasDraft = false;
        row.publishedAt = "2026-12-01T12:00:00Z";
        row.version++;
        releases[row.version] = notes;
      }
    }
    revision++;
    isDraft = row.hasDraft;
  }
  const version = Number(url.searchParams.get("version") || row.version);
  if (isDraft ? !row.hasDraft : !version || version > row.version) return reply(null, 404);
  if (path.endsWith("/pdf")) {
    res.writeHead(200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=fixture.pdf",
    });
    return res.end("%PDF-1.7\n% Local download fixture\n%%EOF");
  }
  return reply({
    ...row,
    version,
    isDraft,
    revision: String(revision),
    publisher: "Test owner",
    commentary: isDraft ? notes : releases[row === old ? 0 : version],
    versions: Array.from({ length: row.version }, (_, index) => index + 1),
    opening: { balance: money(0), cash: money(0), owed: money(0) },
    report,
    previous: flows,
    entries,
    issues: row.blocked ? [{ id: "1", description: "Travel", reason: "Confirm who paid" }] : [],
    obligations: [
      { title: "Equipment advance", status: "Outstanding", amount: 12000, currency: "BDT" },
    ],
  });
};
