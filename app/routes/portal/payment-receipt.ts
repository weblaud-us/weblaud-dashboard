import type { Route } from "./+types/payment-receipt";
import { generatedPdf } from "~/lib/generated-pdf.server";
import { requirePortalUser } from "~/lib/portal.server";
import { segment } from "~/lib/work.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await requirePortalUser(request);
  return generatedPdf(
    request,
    `/portal/invoices/${segment(params.id)}/payments/${segment(params.paymentId)}/receipt`,
  );
}
