import { redirect } from "react-router";
import { LatestReport } from "~/components/finance/latest-report";
import { homeReports } from "~/lib/finance-reports.server";
import {
  BriefcaseBusiness,
  CalendarCheck2,
  CalendarDays,
  CircleCheckBig,
  ClipboardPenLine,
  Clock3,
  CreditCard,
  FileCheck2,
  FileText,
  Landmark,
  LockKeyhole,
  Mail,
  ReceiptText,
  Wallet,
} from "lucide-react";
import {
  HomeHeader,
  HomePanel,
  HomeRow,
  SourceWarning,
  Spotlight,
} from "~/components/portal/home-ui";
import { Progress } from "~/components/ui/progress";
import { LocalTime } from "~/components/ui/local-time";
import type { TodayPage } from "~/components/dashboard/today";
import { COMPANY } from "~/lib/constants";
import { formatDate } from "~/lib/dates";
import { optionalHomeSource } from "~/lib/portal-home.server";
import type { EmployeeSummary } from "~/lib/portal-home";
import { context } from "~/lib/work.server";
import { requirePortalUser } from "~/lib/portal.server";
import { hours, mayUseCompany, monthName } from "~/lib/work";
import type { Route } from "./+types/home";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await requirePortalUser(request);
  if (user.role !== "employee") throw redirect("/portal");
  const [work, page, reports] = await Promise.all([
    context(request).catch((error) => {
      if (error instanceof Response) throw error;
      return null;
    }),
    optionalHomeSource<TodayPage & { home?: EmployeeSummary }>(
      request,
      "/work/today?area=portal&home=1&limit=1",
    ),
    homeReports(request, user),
  ]);
  const home = page?.home;
  const missing = page?.unavailable.slice() ?? [];
  if (!home) missing.push("Home summary");
  const partner = mayUseCompany(user);
  return {
    name: user.firstName,
    today: work?.today ?? page?.today ?? "",
    kind: work?.employmentType,
    workUnavailable: !work,
    setup: work?.setupPending || !work?.hasEmployment,
    lastRemote: work?.remoteMonths.at(-1),
    summary: home?.hours,
    pay: home?.pay,
    company: partner ? home?.company : undefined,
    reports,
    partner,
    missing,
    homeAlerts: page?.alerts ?? null,
  };
}

type Home = Route.ComponentProps["loaderData"];
const timesheet = (month: string) => "/portal/timesheet?month=" + month;
const editor = (date: string) => timesheet(date.slice(0, 7)) + "&day=" + date + "#day-editor";
const statuses = { open: "Open", approved: "Approved", paid: "Paid" };

function NextStep({ home }: { home: Home }) {
  const { summary, kind, setup, today, pay } = home;
  const current = summary?.current;
  const next = summary?.next;
  if (home.workUnavailable)
    return (
      <Spotlight
        icon={Clock3}
        eyebrow="Work details unavailable"
        title="We couldn’t load your employment details"
        action="Reload Home"
        to="/portal/home"
      >
        Check your connection and try again. You can still open your pay history below.
      </Spotlight>
    );
  if (setup || !kind)
    return (
      <Spotlight
        icon={Mail}
        eyebrow="Employment details"
        title={setup ? "Your employment profile needs setup" : "No active work period"}
        action="Contact administrator"
        to={"mailto:" + COMPANY.email}
      >
        {setup
          ? "Ask your administrator to confirm your start date and work arrangement."
          : "Check your start and end dates with your administrator."}{" "}
        {COMPANY.email}
      </Spotlight>
    );
  if (next && (kind === "remote" || next.kind === "returned" || next.kind === "draft")) {
    const labels = {
      returned: ["Correction requested", "Correct hours"],
      draft: ["Continue your draft", "Resume draft"],
      missing: ["Hours missing", "Enter hours"],
      today: ["Log today’s work", "Log hours"],
    };
    const [title, action] = labels[next.kind];
    return (
      <Spotlight
        icon={ClipboardPenLine}
        eyebrow={next.kind === "returned" ? "Timesheet review" : "Your timesheet"}
        title={title + " · " + formatDate(next.date)}
        action={action}
        to={editor(next.date)}
      >
        {next.reason && <p className="mb-1 line-clamp-3">Reviewer’s note · {next.reason}</p>}
        {summary.remaining > 1
          ? `${summary.remaining} days to finish, including this one.`
          : next.kind === "returned"
            ? "Update the entry and resubmit it for review."
            : next.kind === "draft"
              ? "Your changes are saved. Submit the day when it’s ready."
              : "Add your hours and a short work note."}
      </Spotlight>
    );
  }
  if (kind === "onsite")
    return (
      <Spotlight
        icon={Wallet}
        eyebrow="My pay"
        title={pay ? monthName(pay.month) + " payslip" : "Your pay overview"}
        to={pay ? "/portal/payslips/" + pay.month : "/portal/payslips"}
        action={pay ? "Open payslip" : "View My pay"}
      >
        {pay ? "Paid on " + formatDate(pay.paidOn) + ". " : ""}Pay amounts are visible only on your
        private pay pages.
      </Spotlight>
    );
  if (!current)
    return (
      <Spotlight
        icon={Clock3}
        eyebrow="Timesheet"
        title="Check your work log"
        action="Open timesheet"
        to={timesheet(today.slice(0, 7))}
      >
        Your current entry status is unavailable.
      </Spotlight>
    );
  const optional = !current.workingToday && !current.todayStatus && current.status === "open";
  return (
    <Spotlight
      icon={CircleCheckBig}
      eyebrow="Your timesheet"
      title={
        optional
          ? "No hours due today"
          : current.todayStatus === "submitted"
            ? "Today’s hours submitted"
            : "You’re caught up"
      }
      action={optional ? "Log optional hours" : "View month"}
      to={optional ? editor(today) : timesheet(today.slice(0, 7))}
    >
      {optional ? (
        "Today is a day off. Add an entry only if you worked."
      ) : current.receipt?.submittedAt ? (
        <>
          Submission received <LocalTime value={current.receipt.submittedAt} withTime />.
        </>
      ) : (
        "There are no unfinished days in your recent timesheets."
      )}
    </Spotlight>
  );
}

function HoursPanel({ home }: { home: Home }) {
  const current = home.summary?.current;
  const previous = home.summary?.previous;
  const month = home.today.slice(0, 7);
  return (
    <HomePanel title="My timesheet" icon={Clock3} to={timesheet(month)} link="View month">
      {current && (
        <div className="border-b p-5">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
            <span>{monthName(month)}</span>
            <span className="font-medium text-primary">{statuses[current.status]}</span>
          </div>
          <p className="my-3 flex flex-wrap items-baseline gap-2">
            <strong className="text-3xl tracking-tight tabular-nums">
              {hours(current.submittedMinutes)}
            </strong>
            <span className="text-sm text-muted-foreground">submitted</span>
          </p>
          {current.workingDays > 0 && (
            <>
              <Progress
                value={(100 * current.submittedDays) / current.workingDays}
                aria-label="Working days submitted"
                className="h-2"
              />
              <p className="mt-2 text-xs text-muted-foreground">
                {current.submittedDays} of {current.workingDays} working days submitted
              </p>
            </>
          )}
        </div>
      )}
      <div className="divide-y">
        {current?.receipt && (
          <HomeRow
            icon={FileCheck2}
            title={"Last submission · " + formatDate(current.receipt.date)}
            detail={
              current.receipt.submittedAt && (
                <>
                  Received <LocalTime value={current.receipt.submittedAt} withTime />
                </>
              )
            }
            to={editor(current.receipt.date)}
          />
        )}
        {previous && (
          <HomeRow
            icon={CalendarCheck2}
            title={monthName(previous.month)}
            detail={"Monthly review · " + statuses[previous.status]}
            to={timesheet(previous.month)}
          />
        )}
        <HomeRow
          icon={CalendarDays}
          title="Unfinished entries"
          detail={
            home.summary
              ? home.summary.remaining
                ? `${home.summary.remaining} to finish · See all in Today`
                : "No entries due in recent months"
              : "Check Today"
          }
          to="/portal/today?category=Timesheets"
        />
      </div>
    </HomePanel>
  );
}

function MyPay({ home }: { home: Home }) {
  const { pay, today, setup, kind, lastRemote } = home;
  const month = today.slice(0, 7);
  return (
    <HomePanel title="My pay" icon={Wallet} to="/portal/payslips" link="Pay history">
      <div className="divide-y">
        {kind && !setup && (
          <HomeRow
            icon={CreditCard}
            title={monthName(month)}
            detail={
              (kind === "remote" ? "Remote" : "Onsite") +
              " · " +
              (pay === undefined
                ? "Payment status unavailable"
                : pay?.month === month
                  ? "Paid"
                  : "No payment recorded yet")
            }
            to="/portal/payslips"
          />
        )}
        <HomeRow
          icon={ReceiptText}
          title={
            pay
              ? monthName(pay.month) + " payslip"
              : pay === null
                ? "No payslips yet"
                : "Payslips unavailable"
          }
          detail={pay ? "Paid on " + formatDate(pay.paidOn) : "View My pay"}
          to={pay ? "/portal/payslips/" + pay.month : "/portal/payslips"}
        />
        {lastRemote && kind !== "remote" && (
          <HomeRow
            icon={FileText}
            title="Past remote timesheets"
            detail={"Last remote month · " + monthName(lastRemote)}
            to={timesheet(lastRemote)}
          />
        )}
        <p className="flex gap-2 p-4 text-xs text-muted-foreground">
          <LockKeyhole size={14} className="shrink-0" aria-hidden />
          Amounts are hidden on Home.
        </p>
      </div>
    </HomePanel>
  );
}

export default function EmployeeHome({ loaderData: home }: Route.ComponentProps) {
  const { kind, company, missing, partner } = home;
  return (
    <div className="grid min-w-0 gap-5 [overflow-wrap:anywhere]">
      <HomeHeader
        name={home.name}
        subtitle={
          kind === "remote" ? "Your work log and pay history." : "Your employment and pay details."
        }
      >
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          {home.today && (
            <>
              <CalendarDays size={16} />
              {formatDate(home.today)}
            </>
          )}
        </span>
      </HomeHeader>
      <SourceWarning missing={missing} />
      <NextStep home={home} />
      <div
        className={
          "grid min-w-0 items-start gap-5 " + (kind === "remote" ? "@[760px]:grid-cols-2" : "")
        }
      >
        {kind === "remote" && <HoursPanel home={home} />}
        <MyPay home={home} />
      </div>
      {partner && <LatestReport items={home.reports} base="/portal/finance" />}
      {partner && (
        <HomePanel title="Company" icon={BriefcaseBusiness}>
          <div className="divide-y">
            {(
              [
                ["Team hours", "team", "team-hours", CalendarCheck2],
                ["Payroll", "payroll", "payroll", Wallet],
                ["Finance", "finance", "finance", Landmark],
              ] as const
            ).map(([title, key, path, icon]) => {
              const count =
                !company || missing.includes(key === "finance" ? "Finance" : "Payroll")
                  ? null
                  : company[key];
              return (
                <HomeRow
                  key={path}
                  title={title}
                  icon={icon}
                  to={"/portal/" + path}
                  detail={
                    count === null
                      ? "Review count unavailable"
                      : count === 0
                        ? "Nothing waiting"
                        : `${count} ${count === 1 ? "action" : "actions"} to review`
                  }
                />
              );
            })}
          </div>
        </HomePanel>
      )}
    </div>
  );
}
