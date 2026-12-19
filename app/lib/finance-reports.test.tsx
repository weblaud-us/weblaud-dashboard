import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryRouter,
  data,
  MemoryRouter,
  Outlet,
  redirect,
  RouterProvider,
} from "react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { LatestReport } from "~/components/finance/latest-report";
import Report, { action } from "~/routes/finance/report";
import Reports from "~/routes/finance/reports";
import { loader as pdf } from "~/routes/finance/report-pdf";
import { homeReports, reportRequest } from "./finance-reports.server";
import {
  latestPublished,
  previousMonth,
  reportPath,
  type ReportDetail,
  type ReportSummary,
} from "./finance-reports";
import { readFinance, requireFinanceUser, writeFinance } from "./finance.server";
import { generatedPdf } from "./generated-pdf.server";
import type { PortalUser } from "./types";

vi.mock("./finance.server", () => ({
  readFinance: vi.fn(),
  requireFinanceUser: vi.fn(),
  writeFinance: vi.fn(),
}));
vi.mock("./generated-pdf.server", () => ({ generatedPdf: vi.fn() }));

const user = { role: "employee", isActive: true, isPartner: true } as PortalUser;
const published = {
  month: "2026-11",
  version: 2,
  publishedAt: "2026-12-03T12:00:00Z",
  hasDraft: true,
  stale: true,
  blocked: 1,
};
const draft = { ...published, month: "2026-12", version: 0, publishedAt: null };
const items: ReportSummary[] = [draft, published];
const url = "https://example.com/portal/finance/reports/2026-11";
const req = new Request(url);
const read = vi.mocked(readFinance);
const auth = vi.mocked(requireFinanceUser);
const write = vi.mocked(writeFinance);

beforeEach(() => {
  vi.resetAllMocks();
  auth.mockResolvedValue({ user, access: "view" });
});

describe("Partner report links", () => {
  it("keeps private drafts out of the partner archive and links to the published month", () => {
    const router = createMemoryRouter([
      {
        path: "/",
        element: <Outlet context={{ base: "/portal/finance", canEdit: false }} />,
        children: [
          {
            index: true,
            element: (
              <Reports
                {...({ loaderData: { items, canEdit: false } } as Parameters<typeof Reports>[0])}
              />
            ),
          },
        ],
      },
    ]);
    const html = renderToStaticMarkup(<RouterProvider router={router} />);
    expect(html).toContain("/portal/finance/reports/2026-11");
    expect(html).not.toContain("December 2026");
    expect(html).not.toContain("Review draft");
    expect(html).not.toContain("Refresh needed");
  });
  it("isolates the newest published month even when an editor has a newer draft", async () => {
    read.mockResolvedValue({ items, canEdit: true });
    const visible = await homeReports(req, user);
    expect(read).toHaveBeenCalledWith(req, "/reports?published=1");
    expect(visible).toEqual([{ month: "2026-11", version: 2, publishedAt: published.publishedAt }]);
    expect(latestPublished([draft])).toBeUndefined();
    for (const base of ["/portal/finance", "/cpadmin/finance"]) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <LatestReport items={items} base={base} />
        </MemoryRouter>,
      );
      expect(html).toContain(base + "/reports/2026-11");
      expect(html).not.toContain("/reports/2026-12");
      expect(html).not.toContain("draft");
    }
  });
  it("does not request reports for inactive, ordinary or client accounts", async () => {
    for (const other of [
      { ...user, isActive: false },
      { ...user, isPartner: false },
      { ...user, role: "user" as const },
    ])
      expect(await homeReports(req, other)).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
  });
  it("isolates report outages, hides revoked access, and preserves login redirects", async () => {
    read.mockRejectedValueOnce(new Error("Unavailable"));
    expect(await homeReports(req, user)).toBeNull();
    read.mockRejectedValueOnce(data({}, { status: 403 }));
    expect(await homeReports(req, user)).toBeUndefined();
    read.mockRejectedValueOnce(redirect("/portal/login"));
    await expect(homeReports(req, user)).rejects.toMatchObject({ status: 302 });
  });
});

describe("Report and PDF selectors", () => {
  it("uses the preceding calendar month at a year boundary", () => {
    expect(previousMonth("2026-01")).toBe("2025-12");
  });
  it.each([
    "draft=1&version=1",
    "draft=1&draft=1",
    "version=2&version=3",
    "draft=true",
    "version=0",
    "version=-2",
    "version=1.2",
  ])("refuses an invalid selector %s", (query) => {
    expect(reportPath("2026-11", new URLSearchParams(query), true)).toBeNull();
  });
  it("rejects invalid months and preserves only the selected version in PDF requests", async () => {
    expect(reportPath("2026-13", new URLSearchParams())).toBeNull();
    const request = new Request(url + "/pdf?version=1&_routes=other");
    await pdf({ request, params: { month: "2026-11" } } as Parameters<typeof pdf>[0]);
    expect(generatedPdf).toHaveBeenCalledWith(request, "/finance/reports/2026-11/pdf?version=1");
  });
  it("blocks direct draft and PDF access for a viewer", async () => {
    for (const file of [false, true]) {
      await expect(
        reportRequest(new Request(url + "?draft=1"), "2026-11", file),
      ).rejects.toMatchObject({ init: { status: 403 } });
    }
    expect(generatedPdf).not.toHaveBeenCalled();
  });
});

function post(body: Record<string, string>) {
  return action({
    request: new Request(url + "?draft=1", { method: "POST", body: new URLSearchParams(body) }),
    params: { month: "2026-11" },
  } as Parameters<typeof action>[0]);
}

describe("Report publication", () => {
  it("refuses viewer mutations before sending anything", async () => {
    await expect(post({ intent: "publish" })).rejects.toMatchObject({ init: { status: 403 } });
    expect(write).not.toHaveBeenCalled();
  });
  it("passes the reviewed revision, preserves the refreshed session and pins the published version", async () => {
    auth.mockResolvedValue({ user: { ...user, role: "admin" }, access: "edit" });
    write.mockResolvedValue({
      result: { ok: true, saved: published },
      headers: { "Set-Cookie": "session=new" },
    });
    const result = await post({
      intent: "publish",
      revision: "reviewed",
      commentary: "Cash on hand",
    });
    expect(write).toHaveBeenCalledWith(expect.any(Request), "POST", "/reports/2026-11/publish", {
      revision: "reviewed",
      commentary: "Cash on hand",
    });
    expect((result as Response).headers.get("Location")).toBe(
      "/portal/finance/reports/2026-11?version=2",
    );
    expect((result as Response).headers.get("Set-Cookie")).toBe("session=new");
  });
  it("saves a draft, shows write conflicts and creates revisions separately", async () => {
    auth.mockResolvedValue({ user: { ...user, role: "admin" }, access: "edit" });
    write.mockResolvedValueOnce({ result: { ok: false, error: "Draft changed" }, headers: {} });
    expect(await post({ intent: "save", revision: "r1", commentary: "" })).toMatchObject({
      data: { error: "Draft changed" },
    });
    expect(write).toHaveBeenCalledWith(expect.any(Request), "PATCH", "/reports/2026-11", {
      revision: "r1",
      commentary: "",
    });
    write.mockResolvedValue({ result: { ok: true, saved: draft }, headers: {} });
    const response = await post({ intent: "revise" });
    expect(write).toHaveBeenLastCalledWith(
      expect.any(Request),
      "POST",
      "/reports/2026-11/revise",
      {},
    );
    expect((response as Response).headers.get("Location")).toBe(
      "/portal/finance/reports/2026-11?draft=1",
    );
  });
});

function renderReport(isDraft: boolean) {
  const amount = { bdt: 120, usd: 1 };
  const flows = Object.fromEntries(
    [
      "operating",
      "reimbursements",
      "clientIncome",
      "contributions",
      "revenue",
      "expenses",
      "net",
      "withdrawals",
      "payouts",
      "takenOut",
    ].map((key) => [key, amount]),
  );
  const balances = { balance: amount, cash: amount, owed: amount };
  const detail = {
    ...published,
    isDraft,
    versions: [1, 2],
    commentary: "Cash received",
    revision: "r1",
    previous: flows,
    opening: balances,
    obligations: [
      { title: "Capital outstanding", amount: 500, currency: "USD", status: "Outstanding" },
    ],
    entries: [
      {
        _id: "row",
        type: "income",
        amount: 1,
        currency: "USD",
        rate: 120,
        month: "2026-11",
        date: null,
        description: "Design invoice",
        value: amount,
        clientSource: "Acme",
        note: "Private ledger detail",
      },
    ],
    issues: [{ id: "1", reason: "Missing date", description: "Invoice" }],
    report: {
      flows,
      now: balances,
      paidByCompany: amount,
      categories: [{ category: "Tools", total: amount, share: 1 }],
      people: [
        {
          _id: "person",
          name: "Partner name",
          contributed: amount,
          paidForCompany: amount,
          paidBack: amount,
          paidForWork: amount,
          withdrawn: amount,
          owed: amount,
        },
      ],
    },
  } as unknown as ReportDetail;
  const router = createMemoryRouter([
    {
      path: "/",
      element: <Outlet context={{ base: "/portal/finance", canEdit: isDraft }} />,
      children: [
        {
          index: true,
          element: (
            <Report
              {...({ loaderData: { detail, canEdit: isDraft } } as Parameters<typeof Report>[0])}
            />
          ),
        },
      ],
    },
  ]);
  return renderToStaticMarkup(<RouterProvider router={router} />);
}

it("offers the PDF for the selected release, without draft controls for viewing partners", () => {
  const html = renderReport(false);
  expect(html).toContain("/reports/2026-11/pdf?version=2");
  expect(html).toContain("Cash received");
  expect(html).toContain("Oct 2026");
  expect(html).toContain("Design invoice");
  expect(html).toContain("Acme");
  expect(html).toContain("Tools");
  expect(html).toContain("100.0%");
  expect(html).toContain("width:100%");
  expect(html).toContain("Partner name");
  expect(html).toContain("Capital outstanding");
  expect(html).not.toContain("Private ledger detail");
  expect(html).not.toContain("draft=1");
  expect(html).not.toContain("Create revision");
});

it("shows blockers and a review link in the admin draft", () => {
  const html = renderReport(true);
  expect(html).toContain("/transactions?show=review");
  expect(html).toContain("Missing date");
  expect(html).toContain("The ledger changed");
  expect(html).toContain("/reports/2026-11/pdf?draft=1");
  expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Publish report/);
});
