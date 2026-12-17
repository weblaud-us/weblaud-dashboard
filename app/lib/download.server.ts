import { BYTE_REQUEST } from "./download";

export function downloadResponse(request: Request, upstream: Response, filename?: string) {
  if (upstream.status !== 200 || !upstream.body) {
    throw new Response("File unavailable", { status: 502 });
  }
  const bytes = request.headers.get(BYTE_REQUEST) === "bytes";
  const headers = new Headers({
    "Cache-Control": "private, no-store, no-transform",
    "X-Content-Type-Options": "nosniff",
    "Content-Type": "application/octet-stream",
    Vary: BYTE_REQUEST,
  });
  if (!bytes) {
    headers.set(
      "Content-Disposition",
      filename
        ? `attachment; filename="${filename}"`
        : upstream.headers.get("Content-Disposition") || "attachment",
    );
    headers.set(
      "Content-Type",
      filename
        ? "application/pdf"
        : upstream.headers.get("Content-Type") || "application/octet-stream",
    );
  }
  return new Response(upstream.body, { headers });
}
