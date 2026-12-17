import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("dashboard server session configuration", () => {
  it("accepts empty optional overrides from the environment template", async () => {
    vi.stubEnv("SESSION_SECRET", "local-fallback-for-the-session-test");
    vi.stubEnv("ADMIN_SESSION_SECRET", "");
    vi.stubEnv("PORTAL_SESSION_SECRET", "  ");
    await expect(import("./session.server")).resolves.toBeDefined();
    await expect(import("./portal.server")).resolves.toBeDefined();
  });

  it("rejects blank secrets when no usable fallback exists", async () => {
    vi.stubEnv("SESSION_SECRET", " ");
    vi.stubEnv("ADMIN_SESSION_SECRET", "");
    vi.stubEnv("PORTAL_SESSION_SECRET", "");
    await expect(import("./session.server")).rejects.toThrow("ADMIN_SESSION_SECRET");
    await expect(import("./portal.server")).rejects.toThrow("PORTAL_SESSION_SECRET");
  });
});
