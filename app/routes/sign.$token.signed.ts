import type { Route } from "./+types/sign.$token.signed";
import { apiFetchRaw, withClientContext } from "~/lib/api.server";

/**
 * The signed copy for a link recipient: the original document stamped on
 * every page with a signature certificate appended. Same token-only access
 * and same no-store handling as the document route next to it.
 */
export async function loader({ request, params }: Route.LoaderArgs) {
  const response = await withClientContext(request, () =>
    apiFetchRaw(`/public/documents/${params.token}/signed.pdf`),
  );

  if (!response.ok) {
    throw new Response("This signed copy is no longer available", {
      status: response.status === 404 ? 404 : 410,
    });
  }

  return new Response(response.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=document-signed.pdf",
      "Cache-Control": "no-store, private",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
