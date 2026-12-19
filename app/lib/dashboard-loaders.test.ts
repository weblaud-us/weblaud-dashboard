import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("SESSION_SECRET", "dashboard-loader-test");
vi.stubEnv("API_BASE_URL", "http://localhost/api/v1");
const { createAdminSession, requireAdminUser } = await import("./session.server");
const { createPortalSession } = await import("./portal.server");
const { loader: layout } = await import("../routes/admin/layout");
const { loader: home } = await import("../routes/admin/dashboard");
const { loader: portalLayout } = await import("../routes/portal/layout");
const { loader: invoices } = await import("../routes/admin/invoices/index");
const { loader: documents } = await import("../routes/admin/contracts/index");
const { loader: projects } = await import("../routes/admin/client-projects/index");
afterAll(() => vi.unstubAllEnvs());

const calls: string[] = [];
const replies: Record<string, unknown> = {
  "/dashboard/admin/unread": { newSubmissions: 3, newAudits: 0 },
  "/dashboard/admin/content-counts": { projects: 4, careers: 0, team: null },
  "/portal/notifications": [],
  "/timesheets/team/pending": { count: 7 },
  "/finance/reports": {
    items: [
      { month: "2026-11", version: 0, publishedAt: null, hasDraft: true },
      { month: "2026-10", version: 2, publishedAt: "2026-11-01T00:00:00Z", blocked: 3 },
    ],
  },
};

beforeEach(() => {
  calls.length = 0;
  replies["/users/me"] = { role: "admin", isPartner: true, isActive: true };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const path = new URL(url).pathname.slice("/api/v1".length);
      calls.push(path);
      return Response.json({ success: true, data: replies[path] ?? {} });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const tokens = { accessToken: "test-access", refreshToken: "test-refresh" };
const requestFor = (path: string, cookie: string) =>
  new Request("http://localhost" + path, { headers: { Cookie: cookie.split(";")[0] } });

describe("dashboard loaders", () => {
  it("uses the compact view for all three admin tables", async () => {
    const cookie = await createAdminSession(tokens, "admin@example.test");
    await Promise.all([
      invoices({ request: requestFor("/cpadmin/invoices", cookie) } as Parameters<typeof invoices>[0]),
      documents({ request: requestFor("/cpadmin/contracts", cookie) } as Parameters<typeof documents>[0]),
      projects({ request: requestFor("/cpadmin/client-projects", cookie) } as Parameters<typeof projects>[0]),
    ]);
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => new URL(String(url)));
    expect(urls.map((url) => url.pathname + url.search).sort()).toEqual([
      "/api/v1/client-projects?view=list",
      "/api/v1/contracts?view=list",
      "/api/v1/invoices?view=list",
    ]);
  });

  it("loads the partner admin home with one report lookup and rechecks on the next request", async () => {
    const cookie = await createAdminSession(tokens, "admin@example.test");
    const request = requestFor("/cpadmin", cookie);
    const [shell, page] = await Promise.all([
      layout({ request } as Parameters<typeof layout>[0]),
      home({ request } as Parameters<typeof home>[0]),
      requireAdminUser(request),
    ]);
    expect(calls.sort()).toEqual([
      "/analytics/overview",
      "/dashboard/admin/content-counts",
      "/dashboard/admin/unread",
      "/finance/reports",
      "/leads/admin/summary",
      "/users/me",
      "/work/me",
    ]);
    expect(shell.leadBadges["/cpadmin/contact-submissions"]).toBe(3);
    expect(page.reports).toEqual([
      { month: "2026-10", version: 2, publishedAt: "2026-11-01T00:00:00Z" },
    ]);
    expect(page.stats).toMatchObject({ projects: 4, careers: 0, team: "—", newSubmissions: 3 });
    calls.length = 0;
    await layout({ request: requestFor("/cpadmin/people", cookie) } as Parameters<
      typeof layout
    >[0]);
    expect(calls.sort()).toEqual(["/dashboard/admin/unread", "/users/me", "/work/me"]);
  });

  it("never looks up reports on an ordinary admin's dashboard", async () => {
    replies["/users/me"] = { role: "admin", isActive: true, isPartner: false };
    const cookie = await createAdminSession(tokens, "admin@example.test");
    const request = requestFor("/cpadmin", cookie);
    const page = await home({ request } as Parameters<typeof home>[0]);
    expect(page.reports).toBeUndefined();
    expect(calls).not.toContain("/finance/reports");
  });

  it("only asks for the pending badge for partners and keeps work data out of client requests", async () => {
    const cookie = await createPortalSession(tokens, "staff@example.test");
    const load = () =>
      portalLayout({ request: requestFor("/portal", cookie) } as Parameters<
        typeof portalLayout
      >[0]);
    expect((await load()).pending).toEqual({ count: 7 });
    expect(calls.filter((p) => p === "/users/me")).toHaveLength(1);
    calls.length = 0;
    replies["/users/me"] = { role: "user" };
    expect(await load()).toMatchObject({ pending: null, work: null });
    expect(calls.sort()).toEqual([
      "/portal/dashboard/attention",
      "/portal/notifications",
      "/users/me",
    ]);
  });
});
