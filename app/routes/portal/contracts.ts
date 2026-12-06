import { redirect } from "react-router";

/**
 * Contract-sent emails used to link here before the portal had a documents
 * index. It has one now — /portal/documents lists every contract, quotation,
 * NDA and proposal on the account — so old links land there rather than on
 * the portal home.
 */
export function loader() {
  return redirect("/portal/documents");
}
