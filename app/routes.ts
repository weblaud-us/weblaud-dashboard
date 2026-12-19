import { type RouteConfig, index, route, layout } from "@react-router/dev/routes";

/**
 * The company's books, mounted under both /cpadmin and /portal so that admins
 * and staff each use the sign-in they already have. The same files twice, so
 * every route needs its own id. Who may see what is FinanceAccessGuard's job
 * in the backend; see app/lib/finance.server.ts.
 */
function financeRoutes(area: "admin" | "portal") {
  const id = (name: string) => ({ id: `${area}-finance${name}` });
  return route("finance", "routes/finance/layout.tsx", id(""), [
    index("routes/finance/overview.tsx", id("-overview")),
    route("transactions", "routes/finance/transactions.tsx", id("-transactions")),
    route("transactions/:id", "routes/finance/transactions.$id.tsx", id("-entry")),
    route("fund", "routes/finance/fund.tsx", id("-fund")),
    route("settings", "routes/finance/settings.tsx", id("-settings")),
    route("balances", "routes/finance/balances.tsx", id("-balances")),
    route("reports", "routes/finance/reports.tsx", id("-reports")),
    route("reports/:month", "routes/finance/report.tsx", id("-report")),
    route("history", "routes/finance/history.tsx", id("-history")),
  ]);
}

function workRoutes(area: string) {
  const id = (suffix: string) => ({ id: area + "-work-" + suffix });
  return layout("routes/work/layout.tsx", id("layout"), [
    route("reviews","routes/work/reviews.tsx",id("reviews")),
    route("calendar","routes/work/calendar.tsx",id("calendar")),
    route("leave","routes/work/leave.tsx",id("leave")),
    route("employment-documents","routes/work/documents.tsx",id("documents")),
    route("employment-documents/:id/download","routes/work/document-download.ts",id("document-download")),
    route("timesheet", "routes/work/timesheet.tsx", id("0")),
    route("payslips", "routes/work/payslips.tsx", id("1")),
    route("payslips/:month/pdf", "routes/work/payslip-pdf.ts", id("payslip-pdf")),
    route("payslips/:month", "routes/work/payslip.tsx", id("2")),
    route("team-hours", "routes/work/team-hours.tsx", id("3")),
    route("team-hours/:userId", "routes/work/team-member.tsx", id("4")),
    route("payroll", "routes/work/payroll.tsx", id("5")),
    route("payroll/settings", "routes/work/settings.tsx", id("6")),
  ]);
}
export default [
  // The Weblaud dashboard: the admin panel (/cpadmin) and the client portal
  // (/portal), plus the emailed-link pages (/sign, /email-preferences). The
  // marketing site is a separate app (weblaud-site); nginx sends these path
  // prefixes here and everything else there. See deploy/nginx.conf.

  // URL prefix is deliberately "cpadmin", not "admin": keeps the panel off the
  // path every scanner probes first. The route *files* stay under routes/admin/.
  route("cpadmin/login", "routes/admin/login.tsx"),
  route("cpadmin", "routes/admin/layout.tsx", [
    index("routes/admin/dashboard.tsx"),
    route("support","routes/admin/support.tsx"),
    route("client-projects/:id/delivery","routes/portal/delivery.tsx",{id:"admin-delivery"}),
    route("today", "routes/today.tsx", { id: "admin-today" }),
    route("client-projects/:id/onboarding", "routes/onboarding.tsx", {id:"admin-onboarding"}),
    route("client-projects/:id/questions", "routes/portal/projects.$id.requests.tsx", {id:"admin-project-questions"}),
    route("client-projects/:id/updates", "routes/portal/projects.$id.updates.tsx", {id:"admin-project-updates"}),
    route("client-projects/:id/tasks", "routes/portal/projects.$id.tasks.tsx", {id:"admin-project-tasks"}),
    route("projects", "routes/admin/projects/index.tsx"),
    route("projects/new", "routes/admin/projects/new.tsx"),
    route("projects/:id", "routes/admin/projects/$id.tsx"),
    route("projects/:id/edit", "routes/admin/projects/edit.tsx"),
    route("client-showcase", "routes/admin/client-showcase.tsx"),
    route("insights", "routes/admin/insights/index.tsx"),
    route("insights/new", "routes/admin/insights/new.tsx"),
    route("insights/:id", "routes/admin/insights/$id.tsx"),
    route("insights/:id/edit", "routes/admin/insights/edit.tsx"),
    route("services", "routes/admin/services/index.tsx"),
    route("services/new", "routes/admin/services/new.tsx"),
    route("services/:id", "routes/admin/services/$id.tsx"),
    route("services/:id/edit", "routes/admin/services/edit.tsx"),
    route("careers", "routes/admin/careers/index.tsx"),
    route("careers/new", "routes/admin/careers/new.tsx"),
    route("careers/:id", "routes/admin/careers/$id.tsx"),
    route("careers/:id/edit", "routes/admin/careers/edit.tsx"),
    route("team", "routes/admin/team.tsx"),
    route("team/:id", "routes/admin/team.$id.tsx"),
    route("testimonials", "routes/admin/testimonials.tsx"),
    route("testimonials/:id", "routes/admin/testimonials.$id.tsx"),
    route("faqs", "routes/admin/faqs.tsx"),
    route("faqs/:id", "routes/admin/faqs.$id.tsx"),
    route("about", "routes/admin/about.tsx"),
    route("calculator-config", "routes/admin/calculator-config.tsx"),
    route("contact-info", "routes/admin/contact-info.tsx"),
    route("contact-submissions", "routes/admin/contact-submissions.tsx"),
    route("contact-submissions/:id", "routes/admin/contact-submissions.$id.tsx"),
    route("estimate-submissions", "routes/admin/estimate-submissions.tsx"),
    route("estimate-submissions/:id", "routes/admin/estimate-submissions.$id.tsx"),
    route("audit-submissions", "routes/admin/audit-submissions.tsx"),
    route("audit-submissions/:id", "routes/admin/audit-submissions.$id.tsx"),
    route("applicants", "routes/admin/applicants.tsx"),
    route("applicants/:id", "routes/admin/applicants.$id.tsx"),

    // Client portal / agency OS management.
    route("organizations", "routes/admin/organizations.tsx"),
    route("organizations/:id", "routes/admin/organizations.$id.tsx"),
    route("people", "routes/admin/people.tsx"),
    route("people/:id", "routes/admin/people.$id.tsx"),
    route("client-projects", "routes/admin/client-projects/index.tsx"),
    route("client-projects/new", "routes/admin/client-projects/new.tsx"),
    route("client-projects/:id", "routes/admin/client-projects/$id.tsx"),
    route("client-projects/:id/edit", "routes/admin/client-projects/edit.tsx"),
    route("contracts", "routes/admin/contracts/index.tsx"),
    route("contracts/new", "routes/admin/contracts/new.tsx"),
    route("contracts/:id", "routes/admin/contracts/$id.tsx"),
    route("contracts/:id/edit", "routes/admin/contracts/edit.tsx"),
    route("invoices", "routes/admin/invoices/index.tsx"),
    route("invoices/new", "routes/admin/invoices/new.tsx"),
    route("invoices/:id", "routes/admin/invoices/$id.tsx"),
    route("approvals", "routes/admin/approvals.tsx"),
    route("approvals/:id", "routes/admin/approvals.$id.tsx"),
    route("change-requests", "routes/admin/change-requests.tsx"),
    route("change-requests/:id", "routes/admin/change-requests.$id.tsx"),
    route("audit-log", "routes/admin/audit-log.tsx"),
    route("audit-log/:id", "routes/admin/audit-log.$id.tsx"),
    route("settings", "routes/admin/settings.tsx"),
    financeRoutes("admin"),
    workRoutes("admin"),
    // Not in the nav: a deliberate-error button to confirm Sentry works. See LOCAL_TESTING.md.
    route("sentry-test", "routes/admin/sentry-test.tsx"),
  ]),
  // Outside the admin layout: resource routes with no component, so they must
  // not be matched as a leaf that the layout tries to render.
  route("cpadmin/applicants/export", "routes/admin/applicants.export.ts"),
  route("cpadmin/applicants/:id/resume", "routes/admin/applicants.$id.resume.ts"),
  route("cpadmin/invoices/:id/pdf", "routes/admin/invoices.$id.pdf.ts"),
  route("cpadmin/contracts/:id/certificate", "routes/admin/contracts.$id.certificate.ts"),
  route("cpadmin/contracts/:id/signed", "routes/admin/contracts.$id.signed.ts"),
  route("cpadmin/finance/export", "routes/finance/export.ts", { id: "admin-finance-export" }),
  route("cpadmin/finance/reports/:month/pdf", "routes/finance/report-pdf.ts", { id: "admin-finance-report-pdf" }),

  // Client/staff portal — the project-management dashboard. Separate cookie
  // session and layout from /cpadmin; see app/lib/portal.server.ts.
  route("portal/login", "routes/portal/login.tsx"),
  route("portal/accept-invite", "routes/portal/accept-invite.tsx"),
  // Shared by portal and admin accounts (?from=admin returns to /cpadmin/login).
  route("portal/forgot-password", "routes/portal/forgot-password.tsx"),
  route("portal", "routes/portal/layout.tsx", [
    index("routes/portal/dashboard.tsx"),
    route("home", "routes/portal/home.tsx"),
    route("projects", "routes/portal/dashboard.tsx", { id: "portal-project-list" }),
    route("today", "routes/today.tsx", {id:"portal-today"}),
    route("projects/:id/onboarding", "routes/onboarding.tsx", {id:"portal-onboarding"}),
    route("review-queue", "routes/portal/review-queue.tsx"),
    route("billing", "routes/portal/billing.tsx"),
    route("invoices/:id/history","routes/portal/payment-history.tsx"),
    // Every contract, quotation, NDA and proposal on the account — including
    // org-level ones that belong to no project. See portalDocumentsLink().
    route("documents", "routes/portal/documents.tsx"),
    route("settings", "routes/portal/settings.tsx"),
    // A client org's own people — client admins invite and manage; see portal-team.controller.ts.
    route("team", "routes/portal/team.tsx"),
    financeRoutes("portal"),
    workRoutes("portal"),
    // Eight top-level tabs (Overview, Work, Updates, Discussion, Activity,
    // Files, Decisions, Billing) plus Time and Manage for staff; tabs with
    // sub-pages are layout routes. Every page reads the parent's
    // already-fetched project via useOutletContext() (see
    // ProjectWorkspaceContext in projects.$id.tsx) and the section layouts
    // forward that context unchanged. URLs mirror the backend's
    // portal-links.util.ts — see app/lib/portal-paths.ts.
    route("projects/:id", "routes/portal/projects.$id.tsx", { id: "portal-project" }, [
      index("routes/portal/projects.$id._index.tsx"),
      route("work", "routes/portal/projects.$id.work.tsx", [
        index("routes/portal/projects.$id.section-index.ts", { id: "portal-work-index" }),
        route("tasks", "routes/portal/projects.$id.tasks.tsx"),
        route("timeline", "routes/portal/projects.$id.work.timeline.tsx"),
      ]),
      route("updates", "routes/portal/projects.$id.updates.tsx"),
      route("discussion", "routes/portal/projects.$id.discussion.tsx"),
      route("messages", "routes/portal/project-messages.tsx"),
      route("delivery","routes/portal/delivery.tsx"),
      route("activity", "routes/portal/projects.$id.activity.tsx"),
      route("files", "routes/portal/projects.$id.files.tsx"),
      route("decisions", "routes/portal/projects.$id.decisions.tsx", [
        index("routes/portal/projects.$id.section-index.ts", { id: "portal-decisions-index" }),
        route("approvals", "routes/portal/projects.$id.approvals.tsx"),
        route("change-requests", "routes/portal/projects.$id.change-requests.tsx"),
        route("questions", "routes/portal/projects.$id.requests.tsx"),
      ]),
      route("billing", "routes/portal/projects.$id.billing.tsx", [
        index("routes/portal/projects.$id.section-index.ts", { id: "portal-billing-index" }),
        route("invoices", "routes/portal/projects.$id.invoices.tsx"),
        route("contract", "routes/portal/projects.$id.contract.tsx"),
      ]),
      route("time", "routes/portal/projects.$id.time.tsx"),
      route("manage", "routes/portal/projects.$id.manage.tsx"),
    ]),
  ]),
  // PERMANENT: the pre-2026-10 flat project tabs. Notification links stored
  // in the database and in emails already sent point here — never remove.
  // (No "discussion": its old URL is the current URL — see LEGACY_SECTIONS.)
  ...(["tasks", "approvals", "change-requests", "requests", "invoices", "contract"] as const).map(
    (old) =>
      route(`portal/projects/:id/${old}`, "routes/portal/projects.$id.legacy.ts", {
        id: `portal-legacy-${old}`,
      }),
  ),
  // Outside the portal layout: resource routes with no component.
  route("portal/invoices/:id/payments/:paymentId/receipt", "routes/portal/payment-receipt.ts"),
  route("portal/invoices/:id/pdf", "routes/portal/invoices.$id.pdf.ts"),
  route("portal/finance/export", "routes/finance/export.ts", { id: "portal-finance-export" }),
  route("portal/finance/reports/:month/pdf", "routes/finance/report-pdf.ts", { id: "portal-finance-report-pdf" }),
  // Public — the "Pay by card" link on an invoice PDF. The token is the only
  // credential. Under /portal so nginx already sends it to this app.
  // Backend: public-payment.controller.ts.
  route("portal/pay/:id/:token", "routes/portal/pay.$id.$token.tsx"),
  route("portal/contracts/:id/certificate", "routes/portal/contracts.$id.certificate.ts"),
  route("portal/contracts/:id/signed", "routes/portal/contracts.$id.signed.ts"),
  route("portal/contracts/:id/document", "routes/portal/contracts.$id.document.ts"),
  route("portal/notifications/count", "routes/portal/notifications.count.ts"),
  route("portal/notifications/chrome", "routes/portal/notifications.chrome.ts"),
  route("portal/push", "routes/portal/push.ts"),
  route("cpadmin/files/:id/download","routes/portal/files.$id.download.ts",{id:"admin-delivery-file"}),
  route("portal/files/:id/download", "routes/portal/files.$id.download.ts"),
  // Redirect-only routes for links in notification emails. Invoices and
  // contracts have no standalone portal page (they live on a project's tabs),
  // and emails sent before the URL fix carry a doubled /portal/portal/ prefix
  // — these keep every link already sitting in someone's inbox working.
  route("portal/invoices/:id", "routes/portal/invoices.$id.ts"),
  route("portal/contracts", "routes/portal/contracts.ts"),
  route("portal/portal/*", "routes/portal/doubled-prefix.ts"),
  // Public — no portal session required. See users.controller.ts#unsubscribe.
  route("email-preferences/unsubscribe", "routes/portal/email-preferences.unsubscribe.tsx"),

  // Signing by emailed link, for a recipient with no portal account. The
  // token in the URL is the only credential, so these pages are noindex and
  // every page in this app is noindex (root.tsx). Backend: public-contract.controller.ts.
  route("sign/:token", "routes/sign.$token.tsx"),
  route("sign/:token/document", "routes/sign.$token.document.ts"),
  route("sign/:token/signed", "routes/sign.$token.signed.ts"),

  // Must stay last: a 404 for unknown /portal/* and /cpadmin/* URLs. Any other
  // path never reaches this app (nginx routes it to the marketing site).
  route("*", "routes/$.tsx"),
] satisfies RouteConfig;
