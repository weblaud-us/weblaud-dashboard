# Client and employee portal workflows

**Local implementation · 17 December 2026**

The [rollout plan](../CLIENT_EMPLOYEE_PORTAL_PLAN.md) describes the pilot. The [Home guide](PORTAL_HOME_PILOT.md) explains the role fixtures and switches for releases 0 and 1. These screenshots use sample accounts.

## Release 2 · File reviews and work reports

1. In **Projects → Files**, the project manager shares a client-visible file. In **Decisions**, select the version, describe the decision and add a review date if needed. The reviewed version is preserved.
2. A client administrator opens the exact file and approves it or requests changes with a comment. Viewers can read the published material. Only one decision succeeds if two people submit at once.
3. After a return, link an assigned, dated project task. The board link lets the manager create a task first. Quote extra scope through the existing change request process. Upload the revision against the latest file and send it for review with a description of the changes. Previous feedback and the latest review stay linked.
4. Open **Projects → More → Messages** to search updates, discussions, mentions and questions. Select a result to open the original conversation.
5. In **Timesheet**, save a draft or submit the day once. Expand **Work report** for submitted entries and total time. Partners can review submitted entries in Team hours. Returned dates open from Today and resubmission updates the same entry. Existing monthly approval and payment locks apply.

[Project messages](../dashboard-previews/portal-services/messages-1366.png) · [Monthly work](../dashboard-previews/portal-services/monthly-report-375.png)

## Release 3 · Handover, billing and support

- Under **Projects → More → Handover & support**, a project manager selects approved versions, documentation, transfer instructions and a support contact. Share credentials separately through a secure channel. Check the contents before publishing. Each project has one preserved package.
- A published package requires client administrator acknowledgment or a recorded administrator exception before project completion. Projects without a published package retain their existing completion process.
- Client administrators can open, reply to and reopen issues. The project manager handles triage, assignment, status and links to change requests. An issue linked to a quote can enter In progress after acceptance or invoicing. The admin **Support** queue lists unresolved issues by time since last update. Today surfaces pending actions for the responsible participants.
- From **Billing**, open payment history for an invoice. **Download receipt PDF** creates a WebLaud receipt for the selected confirmed payment in the invoice currency. The invoice PDF remains available. Failed, pending and refund-flagged payments are excluded.

[Mobile handover](../dashboard-previews/portal-services/handover-375.png) · [Payment history](../dashboard-previews/portal-services/payments-1366.png)

## Release 4 · Staff services

Open **Staff services** from the portal or admin navigation. On a phone use **More**.

| Page | What staff can do | Who else can act |
|---|---|---|
| Calendar & news | Browse holidays, working days, announcements and approved absences. | Partners manage holidays. Administrators and partners can publish expiring announcements for all staff, remote staff, onsite staff or partners. |
| Leave | Select dates and an active administrator, add a private reason, track the outcome or cancel a pending request. Overlapping pending or approved dates are blocked. | Only the selected administrator can decide with a reason. The calendar shows names and dates only. Leave has no effect on scheduled hours or payroll. |
| Employment files | Download personal PDFs, review earlier versions and inspect download history. | An administrator can upload a PDF of up to 4 MB to another staff member and replace a version they published. Only the recipient and publishing administrator can download it. |

[Calendar](../dashboard-previews/portal-services/calendar-375.png) · [Leave](../dashboard-previews/portal-services/leave-1366.png) · [Employment files](../dashboard-previews/portal-services/employee-documents-1366.png)

## Release 5 · Private reviews and reminders

In **Private reviews**, create a goal, name an active administrator and set a review date. The employee submits progress and the designated administrator requests changes or completes the review with feedback. Only those two people can open its contents. Self-review is blocked. Other administrators cannot see the private notes.

Opt into a due-date reminder when creating a goal. Pending decisions and returned feedback appear in **Today** with generic labels. Snooze a review for one, three or seven days. The next action moves to the responsible participant and clears on completion. Reminders are calculated in the app when Today loads. No reminder email or scheduled worker is required. Employee project access and attendance remain outside this release.

[Private reviews](../dashboard-previews/portal-services/reviews-1366.png) · [Phone view](../dashboard-previews/portal-services/reviews-375.png)

[Administrator leave decision](../dashboard-previews/portal-services/review-leave-375.png) · [Private feedback](../dashboard-previews/portal-services/review-goal-1366.png) · [Support triage](../dashboard-previews/portal-services/support-triage-1366.png)

## Generated documents

- **Billing → Payment history** offers a PDF for each confirmed payment. The receipt shows its reference, amount and date. The existing invoice PDF keeps its approved design.
- **My pay → Payslips** offers a private PDF and a printable view of the recorded payment. A reversal removes access to that payment. Employee uploads remain unchanged.
- **Documents** offers a WebLaud certificate of acceptance. Signed copies carry a small WebLaud mark beside each signature reference and include a certificate showing the signature records and audit trail. The original file stays unchanged.

The API renders PDFs with the invoice's vector logo and Carlito fonts. Keep `dist/modules/invoice/pdf/fonts` with the backend build. Deploy the API before the dashboard so the receipt and payslip routes are available.

## Verification and pilot handoff

Local checks passed on 17 December 2026. Both applications built successfully. The dashboard passed type checking and 174 tests. Existing source-map warnings remain. The backend passed 752 unit tests, 13 operations integration tests and 17 payroll and finance integration tests. Chromium completed the 20 baseline sign-in scenarios and checked 11 additional page and role combinations at four widths.

A separate visible Chromium walkthrough passed 20 workflow checks against the built dashboard, Nest API and an isolated local MongoDB database. Six disposable accounts covered leave, private goal feedback and resubmission, reviewer privacy, timesheet persistence, support replies at 375 CSS pixels, viewer permissions, approval, handover and employment documents. Project and employment PDFs matched the uploaded bytes over both HTTP and HTTPS. The employee history showed one download after a refresh. The HTTP fallback fetches the file into a browser blob before saving. HTTPS uses native streaming. The local HTTPS test proxy translated the local origin for the HTTP app server.

With one client administrator and one viewer, a test SMTP inbox received one approval email for the administrator. Read-only viewers can download shared files but cannot change or approve them. A separate nginx container accepted both upload routes with multipart overhead and rejected oversized requests. Verify the deployed proxy, production storage and outbound mail separately.

- Run the dashboard checks and the local browser runner described in the [Home guide](PORTAL_HOME_PILOT.md). That runner uses a synthetic API. It checks navigation, forms and reflow at 320, 375, 768 and 1366 CSS pixels.
- From `backend`, run `npx tsc --noEmit`, `npm test -- --runInBand 'dashboard|task|client-project|work'`, `npx jest --runInBand --config test/jest-operations.json` and `npx jest --runInBand --config test/jest-finance.json`. The integration tests require an isolated MongoDB instance on loopback port 27018. They exercise persisted decisions, access controls, concurrent requests, document downloads and payroll regressions.
- For a pilot, deploy the compatible backend first and use test accounts with an active administrator. The new support and staff-service collections are created on first write. The payroll and timesheet collections need their unique indexes before enabling workspace writes. Employment PDFs reside in the application database. Include them in access, retention and backup planning. The Home rollout switches only control landing pages. The new service and project routes are available to authorized roles as soon as the dashboard and backend ship.
- Before wider release, observe a client revision and handover, a returned workday, a leave decision and a private goal review with participants. Check access after a role change. Preserve submitted records during rollback. The automated checks do not measure real-user completion time.

Follow the [backend upgrade checklist](../backend/DEPLOYMENT.md#portal-and-employee-workspace-upgrade) before the server update. The employee workspace requires the Finance partner cutover and verified indexes. Staff service writes return 503 until work mode is enabled. The dashboard deploys automatically on a push to main.
