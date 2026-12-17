import { afterEach, describe, expect, it, vi } from "vitest";
import { BYTE_REQUEST, fetchDownload } from "./download";
import { downloadResponse } from "./download.server";

const url = "http://localhost/portal/files/123/download";
const pdf = () =>
  new Response("%PDF-test", {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="guide.pdf"',
    },
  });
afterEach(() => vi.unstubAllGlobals());

describe("private downloads", () => {
  it("streams normal requests as uncached attachments", async () => {
    const response = downloadResponse(new Request(url), pdf());
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="guide.pdf"');
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store, no-transform");
    expect(await response.text()).toBe("%PDF-test");
  });

  it("uses a generic name for private employment PDFs", () => {
    const response = downloadResponse(new Request(url), pdf(), "employment-document.pdf");
    expect(response.headers.get("Content-Disposition")).toBe(
      'attachment; filename="employment-document.pdf"',
    );
  });

  it("fetches only same-origin bytes without a second attachment request", async () => {
    const fetcher = vi.fn(async (href: string, init: RequestInit) => {
      expect(init.mode).toBe("same-origin");
      expect(init.redirect).toBe("error");
      const request = new Request(href, init);
      expect(request.headers.get(BYTE_REQUEST)).toBe("bytes");
      const response = downloadResponse(request, pdf());
      expect(response.headers.has("Content-Disposition")).toBe(false);
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      return response;
    });
    vi.stubGlobal("fetch", fetcher);
    expect(await (await fetchDownload(url)).text()).toBe("%PDF-test");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    new Response(null, { status: 204 }),
    new Response("Access denied", { status: 403 }),
    new Response("<html>Login</html>", { headers: { "Content-Type": "text/html" } }),
    new Response("", { headers: { "Content-Type": "application/octet-stream" } }),
  ])("rejects failed, empty or HTML responses", async (response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    await expect(fetchDownload(url)).rejects.toThrow();
  });
});
