import { beforeEach, describe, expect, it, vi } from "vitest";
import { redirect } from "react-router";

vi.mock("./session.server", () => ({ callAdminApi: vi.fn(), requireAdminUser: vi.fn() }));
vi.mock("./portal.server", () => ({ callPortalApi: vi.fn(), requirePortalUser: vi.fn() }));
vi.mock("./api.server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api.server")>()),
  apiFetch: vi.fn(),
  apiFetchRaw: vi.fn(),
}));

const { callAdminApi, requireAdminUser } = await import("./session.server");
const { callPortalApi, requirePortalUser } = await import("./portal.server");
const { ApiError, apiFetch } = await import("./api.server");
const { readFinance, requireFinanceUser, writeFinance, writeArea, createEntry } =
  await import("./finance.server");

type Call = (request: Request, fn: (token: string) => Promise<unknown>) => Promise<unknown>;
const adminCall = vi.mocked(callAdminApi as unknown as Call);
const portalCall = vi.mocked(callPortalApi as unknown as Call);
const fetchApi = vi.mocked(apiFetch);

const page = (path: string, cookie = "__weblaud_admin_session=old; theme=dark") =>
  new Request(`http://localhost${path}`, { method: "POST", headers: { Cookie: cookie } });

/** The calls the session helpers make with the token they were given. */
const passThrough: Call = (_request, fn) => fn("token");

beforeEach(() => {
  vi.resetAllMocks();
  adminCall.mockImplementation(passThrough);
  portalCall.mockImplementation(passThrough);
});

describe.each(["portal", "cpadmin"])("work writes through %s", (area) => {
  it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
    "preserves a %s request through one refresh",
    async (method) => {
      const session = area === "portal" ? portalCall : adminCall;
      const cookie = area === "portal" ? "__weblaud_portal_session" : "__weblaud_admin_session";
      const url = "/" + area + "/timesheet";
      const renewed = cookie + "=new; Path=/; HttpOnly";
      session.mockImplementationOnce(async () => {
        throw redirect(url, { headers: { "Set-Cookie": renewed } });
      });
      const body = method === "DELETE" ? undefined : { requestId: "same-intent", revision: 3 };
      fetchApi.mockResolvedValue({ revision: 4 });
      const path = "/timesheets/me/days/2026-12-16" + (method === "DELETE" ? "?revision=3" : "");
      const response = await writeArea(page(url, cookie + "=old; theme=dark"), method, path, body);
      expect(session).toHaveBeenCalledTimes(2);
      expect(session.mock.calls[1][0].headers.get("Cookie")).toBe("theme=dark; " + cookie + "=new");
      expect(fetchApi).toHaveBeenCalledExactlyOnceWith(path, {
        accessToken: "token",
        method,
        body,
      });
      expect(response.headers).toEqual({ "Set-Cookie": renewed });
    },
  );
  it("does not repeat an unconfirmed payment", async () => {
    fetchApi.mockRejectedValue(new Error("socket closed"));
    const response = await writeArea(page("/" + area + "/payroll"), "POST", "/payroll/test", {
      requestId: "same-intent",
    });
    expect(fetchApi).toHaveBeenCalledTimes(1);
    expect(response.result).toMatchObject({
      ok: false,
      error: expect.stringContaining("Check the current record"),
    });
  });
});

describe("writeFinance", () => {
  it("saves through the admin sign-in under /cpadmin", async () => {
    fetchApi.mockResolvedValue({ _id: "e1" });
    const { result, headers } = await writeFinance(
      page("/cpadmin/finance/transactions"),
      "POST",
      "/entries",
      { a: 1 },
    );
    expect(result).toEqual({ ok: true, saved: { _id: "e1" } });
    expect(headers).toEqual({});
    expect(adminCall).toHaveBeenCalledTimes(1);
    expect(portalCall).not.toHaveBeenCalled();
    expect(fetchApi).toHaveBeenCalledWith("/finance/entries", {
      method: "POST",
      accessToken: "token",
      body: { a: 1 },
    });
  });

  it("saves through the portal sign-in under /portal", async () => {
    fetchApi.mockResolvedValue({});
    await writeFinance(page("/portal/finance/transactions"), "PATCH", "/settings", {});
    expect(portalCall).toHaveBeenCalledTimes(1);
    expect(adminCall).not.toHaveBeenCalled();
  });

  it("saves again with the renewed cookie instead of losing the form", async () => {
    const renewed = "__weblaud_admin_session=new; Max-Age=604800; Path=/; HttpOnly; SameSite=Lax";
    adminCall.mockImplementationOnce(async () => {
      throw redirect("http://localhost/cpadmin/finance/transactions", {
        headers: { "Set-Cookie": renewed },
      });
    });
    fetchApi.mockResolvedValue({ _id: "e2" });

    const { result, headers } = await writeFinance(
      page("/cpadmin/finance/transactions"),
      "POST",
      "/entries",
      {},
    );

    expect(result).toEqual({ ok: true, saved: { _id: "e2" } });
    expect(headers).toEqual({ "Set-Cookie": renewed });
    expect(adminCall).toHaveBeenCalledTimes(2);
    const retried = adminCall.mock.calls[1][0];
    // The session cookie is swapped; the others stay.
    expect(retried.headers.get("Cookie")).toBe("theme=dark; __weblaud_admin_session=new");
    expect(fetchApi).toHaveBeenCalledTimes(1);
  });

  it("lets the login redirect through when the sign-in can't be renewed", async () => {
    adminCall.mockImplementation(async () => {
      throw redirect("/cpadmin/login", {
        headers: { "Set-Cookie": "__weblaud_admin_session=; Max-Age=0" },
      });
    });
    const write = writeFinance(page("/cpadmin/finance"), "POST", "/entries", {});
    await expect(write).rejects.toBeInstanceOf(Response);
    expect(adminCall).toHaveBeenCalledTimes(1);
  });

  it("shows the API's validation sentences", async () => {
    fetchApi.mockRejectedValue(
      new ApiError(400, "Validation failed", [
        { field: "amount", errors: ["The amount must be above 0."] },
        { field: "date", errors: ["Choose a date."] },
      ]),
    );
    const { result } = await writeFinance(page("/cpadmin/finance"), "POST", "/entries", {});
    expect(result).toEqual({ ok: false, error: "The amount must be above 0. Choose a date." });
  });

  it("passes on a refusal or a conflict as it was worded", async () => {
    fetchApi.mockRejectedValueOnce(
      new ApiError(403, "You can look at Finance but not change anything."),
    );
    expect((await writeFinance(page("/portal/finance"), "POST", "/entries", {})).result).toEqual({
      ok: false,
      error: "You can look at Finance but not change anything.",
    });
    fetchApi.mockRejectedValueOnce(
      new ApiError(409, "Someone else changed this entry after you opened it."),
    );
    expect(
      (await writeFinance(page("/portal/finance"), "POST", "/entries", {})).result,
    ).toMatchObject({
      error: "Someone else changed this entry after you opened it.",
    });
  });

  it("never shows the reason for an unexpected failure", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchApi.mockRejectedValue(new TypeError("fetch failed: secret internals"));
    const { result } = await writeFinance(page("/cpadmin/finance"), "POST", "/entries", {});
    expect(result).toEqual({
      ok: false,
      error: "Could not confirm the result. Check the current record before retrying.",
    });
    quiet.mockRestore();
  });
});

describe("createEntry", () => {
  it("refuses a form it can't read without calling the API", async () => {
    const form = new FormData();
    form.set("type", "expense");
    form.set("amount", "0");
    const { result } = await createEntry(page("/cpadmin/finance"), form);
    expect(result).toEqual({ ok: false, error: "Enter an amount above 0." });
    expect(adminCall).not.toHaveBeenCalled();
  });
});

describe("readFinance", () => {
  it("turns a 403 into a 403 page, which the finance layout explains", async () => {
    fetchApi.mockRejectedValue(new ApiError(403, "You don't have access to Finance."));
    const error = (await readFinance(page("/portal/finance"), "/report").catch(
      (e: unknown) => e,
    )) as { init?: { status?: number }; data?: unknown };
    expect(error.init?.status).toBe(403);
    expect(error.data).toEqual({ message: "You don't have access to Finance." });
  });

  it("lets other failures through", async () => {
    fetchApi.mockRejectedValue(new ApiError(500, "Boom"));
    await expect(readFinance(page("/portal/finance"), "/report")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("requireFinanceUser", () => {
  const user = (role: string, financeAccess?: string) =>
    ({ _id: "u", role, financeAccess, isActive: true }) as never;

  it("ignores legacy grants and allows eligible partners", async () => {
    vi.mocked(requirePortalUser).mockResolvedValue(user("manager", "view"));
    expect((await requireFinanceUser(page("/portal/finance"))).access).toBe("none");
    for (const role of ["employee", "manager"]) {
      vi.mocked(requirePortalUser).mockResolvedValue({
        role, isPartner: true, isActive: true, financeAccess: "edit",
      } as never);
      expect((await requireFinanceUser(page("/portal/finance"))).access).toBe("view");
    }
    vi.mocked(requireAdminUser).mockResolvedValue(user("admin"));
    expect((await requireFinanceUser(page("/cpadmin/finance"))).access).toBe("none");
  });

  it("limits editing to active partner admins in either workspace", async () => {
    for (const isActive of [true, false]) {
      const admin = { role: "admin", isActive, isPartner: true, financeAccess: "none" } as never;
      vi.mocked(requireAdminUser).mockResolvedValue(admin);
      vi.mocked(requirePortalUser).mockResolvedValue(admin);
      for (const path of ["/cpadmin/finance", "/portal/finance"])
        expect((await requireFinanceUser(page(path))).access).toBe(isActive ? "edit" : "none");
    }
  });

  it("never gives a client access, whatever the record says", async () => {
    vi.mocked(requirePortalUser).mockResolvedValue(user("user", "edit"));
    expect((await requireFinanceUser(page("/portal/finance"))).access).toBe("none");
  });
});
