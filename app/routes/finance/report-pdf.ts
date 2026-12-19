import type { Route } from "./+types/report-pdf";
import { reportRequest } from "~/lib/finance-reports.server";
import { generatedPdf } from "~/lib/generated-pdf.server";

export async function loader({ request, params }: Route.LoaderArgs) {
  const { path } = await reportRequest(request, params.month, true);
  return generatedPdf(request, "/finance" + path);
}
