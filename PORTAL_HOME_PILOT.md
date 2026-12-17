# Client and employee Home pilot

Local verification completed on 17 December 2026. The production pilot is pending. For releases 2–5, see the [portal workflow guide](PORTAL_SERVICES.md).

## Rollout and rollback

Deploy the compatible backend first. It adds an optional summary to `GET /work/today?area=portal&home=1`. The Home summary itself requires no migration. For a server upgrading from legacy Finance, follow the [employee workspace cutover](../backend/DEPLOYMENT.md#portal-and-employee-workspace-upgrade) first. Existing payroll calculations are unchanged.

Configure each switch independently on the **dashboard server** and restart the dashboard process after changing the environment. An empty value enables Home in development and keeps production on the previous landing page.

| Variable | Pilot example | Enabled destination | Rollback with `off` |
|---|---|---|---|
| `PORTAL_CLIENT_HOME` | `org:<organization-id>` or a comma-separated list of client user IDs | `/portal` with the existing list at `/portal/projects` | The project list returns to `/portal` |
| `PORTAL_EMPLOYEE_HOME` | A comma-separated list of employee user IDs | `/portal/home` | Remote employees open Timesheet and other employees open My pay |

Use `on` to enable a home for its entire role after the pilot. Organization entries apply only to clients. Managers and admins keep their existing workspace. Rollback preserves changes saved through the existing forms. Reopen a fresh session to check the new landing page and navigation.

## Reproduce the local checks

From the dashboard directory, run `npm run typecheck`, `npm test` and `npm run build`. For the browser suite, make Playwright Core and its matching Chromium executable available, then run `node tests/portal-homes/run.cjs`. If the package lives outside the project, set `PLAYWRIGHT_CORE` to its absolute package directory. The runner launches the built app and a synthetic API on loopback ports 5326 and 4326, generates temporary session secrets and shuts down the server after the test. It writes screenshots to `node_modules/.cache/portal-check`.

From the backend directory, run `npx tsc --noEmit`, `npm test -- --runInBand 'dashboard|task|client-project|work'` and `npx jest --runInBand --config test/jest-operations.json`. The integration suite uses a temporary database on the local test MongoDB instance at `127.0.0.1:27018`.

## Verification record

- Dashboard type checking and production build passed. All 174 dashboard tests passed. The existing Vite source map warnings remain.
- The backend build, all 752 unit tests and 13 operations integration tests passed. The editorial migration tests use the archived publication fixture included with the backend.
- Chromium passed 20 sample sign-ins, including four accounts with the new landing pages disabled. The suite checked layouts at 320, 375, 768 and 1366 CSS pixels, light and dark appearance, keyboard access, long names, URL selection, legacy links, viewer controls, a revoked partner role, and retries after unavailable data.
- The client decision and employee correction forms each produced one successful mock write on a double-click. A deliberately failed timesheet save retained the entered note for retry. Checks also covered previous remote periods after moving onsite, a day off, submitted work and incomplete employment setup.
- Unfinished work covers the three most recent remote months plus older remote months with a draft or return. Earlier months remain available through pay history. Home omits salary figures. It shows the current employee’s next correction reason only.

### Automated baseline

One 375-pixel Chromium run with synthetic data. Times start when automation locates an action on a loaded page and end when the destination or receipt appears. Write fixtures include a 200 ms delay. These observations help reproduce regressions. Actual user completion time still needs measurement.

| Task | Previous landing page | New Home | Failed attempts |
|---|---:|---:|---|
| Open the pending decision | 176 ms | 131 ms | 0 |
| Approve the sample deliverable | 428 ms | 583 ms | 0 |
| Open the returned day | 100 ms | 208 ms | 0 |
| Resubmit the corrected day | 436 ms | 641 ms | 1 simulated failure on Home, then success |
| Open the latest payslip | 101 ms | 143 ms | 0 |

## One-week pilot checklist

- [ ] Select a willing client organization with an administrator and viewer, a manager, remote and onsite employees, and two independent payroll reviewers. Verify landing pages in fresh sessions.
- [ ] Observe each person finding the correct record from Home. Record role, task, duration, failed attempts, assistance and outcome. Exclude names, actual notes, document contents and pay amounts.
- [ ] Check real delivery, billing and payroll records against the existing project, timesheet and pay pages. Confirm no change in amounts or access. Verify a correction after a switch from remote to onsite work.
- [ ] Pause the affected rollout for any cross-account disclosure, duplicate write or unexplained pay difference. Switch that home to `off` and verify the previous entry route.
- [ ] Review raw counts at the end of the pilot. Target at least nine of ten unaided attempts reaching the correct record within 30 seconds. Measure reminder volume and correction delays separately over four weeks.
