import type { Route } from "./+types/payslip-pdf";
import { generatedPdf } from "~/lib/generated-pdf.server";
import { segment, workspace } from "~/lib/work.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  await workspace(request);
  return generatedPdf(request, `/payroll/me/${segment(params.month)}/pdf`);
}
