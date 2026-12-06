import type { Route } from "./+types/sign.$token.document";
import { apiFetchRaw, withClientContext } from "~/lib/api.server";

/**
 * Streams the document behind a signing link. The token is the only
 * credential, and it never leaves this server — the browser asks this route,
 * which asks the API, so storage is never reachable from the page.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const response = await withClientContext(request, () =>
    apiFetchRaw(`/public/documents/${params.token}/document`),
  );

  if (!response.ok) {
    throw new Response("This document is no longer available", {
      status: response.status === 404 ? 404 : 410,
    });
  }

  return new Response(response.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=document.pdf",
      // The link is the credential — nothing on this path may be cached by a
      // shared proxy or left in a browser cache for the next person.
      "Cache-Control": "no-store, private",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
