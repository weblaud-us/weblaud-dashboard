// An authenticated browser fetch can request bytes without triggering a
// second attachment request from a local download manager.
export const BYTE_REQUEST = "X-Portal-Download";

export async function fetchDownload(href: string) {
  const response = await fetch(href, {
    mode: "same-origin",
    redirect: "error",
    cache: "no-store",
    headers: { [BYTE_REQUEST]: "bytes" },
  });
  if (
    response.status !== 200 ||
    response.headers.get("Content-Type") !== "application/octet-stream"
  ) {
    throw new Error("Download unavailable");
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error("Empty download");
  return blob;
}
