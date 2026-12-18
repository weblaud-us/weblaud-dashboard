import { afterEach, beforeEach, expect, it, vi } from "vitest";

const publicApi = "https://api.example.test/api/v1";
const send = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("API_BASE_URL", publicApi + "/");
  vi.stubEnv("API_LOOPBACK_PORT", "");
  vi.stubGlobal("fetch", send.mockReset().mockResolvedValue(Response.json({ success: true })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("keeps public routing unless the local API port is explicitly set", async () => {
  const { apiFetch } = await import("./api.server");
  await apiFetch("/users/me");
  expect(send.mock.calls[0][0]).toBe(publicApi + "/users/me");
});

it("uses the local API for server calls while keeping public media and visitor context", async () => {
  vi.stubEnv("API_LOOPBACK_PORT", "4000");
  vi.stubEnv("INTERNAL_API_SECRET", "test-only");
  const { apiFetchRaw, resolveMediaUrl, withClientContext } = await import("./api.server");
  const req = new Request("https://example.test/portal", { headers: { "x-real-ip": "192.0.2.5" } });
  await withClientContext(req, () => apiFetchRaw("/users/me", { accessToken: "test" }));
  expect(send).toHaveBeenCalledWith(
    "http://127.0.0.1:4000/api/v1/users/me",
    expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: "Bearer test",
        "X-Client-IP": "192.0.2.5",
        "X-Internal-Secret": "test-only",
      }),
    }),
  );
  expect(resolveMediaUrl("uploads/a.jpg")).toBe("https://api.example.test/uploads/a.jpg");
  expect(resolveMediaUrl("https://cdn.example.test/a")).toBe("https://cdn.example.test/a");
});

it("does not replay an uncertain write if the internal connection fails", async () => {
  vi.stubEnv("API_LOOPBACK_PORT", "4000");
  const { apiFetch } = await import("./api.server");
  send.mockRejectedValueOnce(new TypeError("reset"));
  await expect(apiFetch("/projects", { method: "POST", body: {} })).rejects.toThrow("reset");
  expect(send).toHaveBeenCalledTimes(1);
});

it.each(["0", "65536", "4000@elsewhere.test"])("rejects an invalid port %s", async (port) => {
  vi.stubEnv("API_LOOPBACK_PORT", port);
  await expect(import("./api.server")).rejects.toThrow("API_LOOPBACK_PORT");
});
