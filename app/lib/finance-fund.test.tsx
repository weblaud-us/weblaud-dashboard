import { describe, expect, it, vi } from "vitest";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import FundPage from "~/routes/finance/fund";
import type { CompanyFund } from "./finance-fund";

vi.mock("./finance.server", () => ({
  readFinance: vi.fn(),
  writeFinance: vi.fn(),
  answer: vi.fn(),
  refused: vi.fn(),
}));

const zero = { bdt: 0, usd: 0 };
const fund: CompanyFund = {
  rows: [
    {
      _id: "row",
      type: "income",
      month: null,
      date: null,
      person: null,
      amount: 130,
      currency: "BDT",
      change: { bdt: 130, usd: 1 },
      balance: null,
      description: "Client deposit",
    },
  ],
  obligations: [
    {
      _id: "due",
      kind: "contribution",
      month: "2026-07",
      description: "Unpaid contribution",
      person: "person",
      amount: 260,
      currency: "BDT",
      paid: 0,
      remaining: 260,
      note: "",
      settled: false,
      settledMonth: null,
      settlementNote: "",
      payments: [],
      candidates: [],
      version: 1,
      importSource: null,
    },
  ],
  balance: { bdt: 130, usd: 1 },
  cash: { bdt: 130, usd: 1 },
  contributionsDue: { bdt: 260, usd: 2 },
  advancesDue: zero,
};

function render(canEdit: boolean) {
  const base = canEdit ? "/cpadmin/finance" : "/portal/finance";
  const loaderData: Parameters<typeof FundPage>[0]["loaderData"] = {
    fund,
    month: "2026-09",
    settings: {
      defaultRate: 130,
      categories: [],
      people: [{ _id: "person", name: "Former partner", kind: "former", active: false }],
    },
  };
  const router = createMemoryRouter([
    {
      path: "/",
      element: <Outlet context={{ base, canEdit }} />,
      children: [
        {
          index: true,
          element: <FundPage loaderData={loaderData} />,
        },
      ],
    },
  ]);
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

describe("Company fund", () => {
  it("shows a partner the books without settlement controls or an invented running balance", () => {
    const html = render(false);
    expect(html).toContain("Former partner");
    expect(html).toContain("Month needed");
    expect(html).toContain("/portal/finance/transactions/row");
    expect(html).not.toContain("Add fund item");
    expect(html).not.toContain("Close without payment");
  });

  it("offers an editor payment linking and non-cash closure", () => {
    const html = render(true);
    expect(html).toContain("Add fund item");
    expect(html).toContain("Link payment");
    expect(html).toContain("Close without payment");
    expect(html).toContain("/cpadmin/finance/transactions/row");
  });
});
