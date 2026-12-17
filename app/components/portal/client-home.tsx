import { Link, useFetcher, useNavigate } from "react-router";
import {
  ArrowRight,
  CalendarCheck2,
  CircleCheckBig,
  FileSignature,
  FileText,
  Flag,
  FolderOpen,
  FolderKanban,
  History,
  MessageCircle,
  MessagesSquare,
  Receipt,
  UserRound,
  Wallet,
} from "lucide-react";
import { HomeHeader, HomePanel, HomeRow, SourceWarning, Spotlight } from "./home-ui";
import { TodayRows, type TodayPage } from "~/components/dashboard/today";
import { LocalTime } from "~/components/ui/local-time";
import { Progress } from "~/components/ui/progress";
import type { ClientHomeData } from "~/lib/portal-home.server";
import { projectPath } from "~/lib/portal-paths";
import { projectStatuses } from "~/lib/attention";
import { formatDate } from "~/lib/dates";
import { CLIENT_STATUS_LABEL } from "~/lib/documents";
import { COMPANY } from "~/lib/constants";

function ActionSpotlight({ row }: { row: TodayPage["items"][number] }) {
  const mark = useFetcher();
  const label =
    row.category === "Onboarding"
      ? "Project setup"
      : row.mention
        ? "New mention"
        : "Needs your attention";
  const timing = row.due
    ? (row.when === "overdue" ? "Overdue since " : "Due ") + formatDate(row.due)
    : row.days === null
      ? ""
      : row.days === 0
        ? "Received today"
        : `Waiting ${row.days} day${row.days === 1 ? "" : "s"}`;
  return (
    <Spotlight
      icon={CalendarCheck2}
      eyebrow={label}
      title={row.title}
      to={row.href}
      action={row.action}
      onOpen={() => {
        if (row.mention)
          mark.submit(
            { intent: "mark-read", id: row.mention },
            { method: "post", action: "/portal" },
          );
      }}
    >
      {[row.projectName, timing].filter(Boolean).join(" · ")}
    </Spotlight>
  );
}

function ProjectSummary({
  project,
  missing,
}: {
  project: NonNullable<ClientHomeData["focus"]>;
  missing: string[];
}) {
  const p = project;
  return (
    <HomePanel
      title="Project progress"
      icon={FolderKanban}
      to={projectPath(p.id)}
      link="Open project"
    >
      <div className="px-4 py-5 @[540px]:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="min-w-0 text-lg font-semibold tracking-tight">{p.name}</h3>
          <span className="rounded-md bg-muted px-2 py-1 text-xs font-medium text-ink-secondary">
            {projectStatuses[p.status]}
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Progress aria-label={p.name + " progress"} className="h-2" value={p.progress} />
          <strong className="shrink-0 whitespace-nowrap text-sm tabular-nums">{p.progress}%</strong>
        </div>
        {p.onboarding && (
          <Link
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            to={projectPath(p.id) + "/onboarding"}
          >
            Open setup checklist <ArrowRight size={15} />
          </Link>
        )}
      </div>
      <div className="divide-y border-t">
        <HomeRow
          icon={Flag}
          title={p.milestone?.title ?? "View timeline"}
          detail={
            p.milestone
              ? "Next milestone" +
                (p.milestone.due ? " · Due " + formatDate(p.milestone.due) : " · No due date")
              : "No upcoming milestones"
          }
          to={projectPath(p.id, "timeline")}
        />
        <HomeRow
          icon={MessagesSquare}
          title={
            p.update?.title ??
            (missing.includes("Updates") ? "Updates unavailable" : "No published updates yet")
          }
          detail={
            p.update && (
              <>
                Last update · <LocalTime value={p.update.at} />
              </>
            )
          }
          to={projectPath(p.id, "updates") + (p.update ? "#record-" + p.update.id : "")}
        />
        <HomeRow
          icon={UserRound}
          title={p.manager || "Project discussion"}
          detail={p.manager ? "Project manager · Ask a question" : "Ask the project team"}
          to={projectPath(p.id, "discussion")}
        />
      </div>
    </HomePanel>
  );
}

function BillingSummary({ billing, missing }: Pick<ClientHomeData, "billing" | "missing">) {
  const doc = billing.document;
  return (
    <HomePanel title="Billing & documents" icon={Wallet} to="/portal/billing" link="Billing">
      <div className="divide-y">
        {billing.balances?.map((row) => {
          let amount: string;
          try {
            amount = new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: row.currency,
              currencyDisplay: "code",
            }).format(row.amount);
          } catch {
            amount = row.currency + " " + row.amount.toLocaleString("en-US");
          }
          return (
            <HomeRow
              key={row.currency}
              icon={Receipt}
              title={amount + " outstanding"}
              detail={[
                row.number,
                row.onReceipt ? "Due on receipt" : row.due && "Due " + formatDate(row.due),
              ]
                .filter(Boolean)
                .join(" · ")}
              to={"/portal/billing#record-" + row.id}
            />
          );
        })}
        {!billing.balances?.length && (
          <HomeRow
            icon={Receipt}
            title={billing.balances ? "No outstanding balance" : "Balance unavailable"}
            to="/portal/billing"
            detail="View invoices"
          />
        )}
        <HomeRow
          icon={FileSignature}
          title={
            doc?.title ?? (missing.includes("Documents") ? "Documents unavailable" : "Documents")
          }
          detail={
            doc
              ? doc.expired && doc.status === "sent"
                ? "Expired"
                : doc.status === "sent"
                  ? "Awaiting signature"
                  : CLIENT_STATUS_LABEL[doc.status]
              : "View all documents"
          }
          to={"/portal/documents" + (doc ? "#record-" + doc.id : "")}
        />
      </div>
    </HomePanel>
  );
}

export function ClientHome({ data, firstName }: { data: ClientHomeData; firstName: string }) {
  const navigate = useNavigate();
  const { page, focus, projects, missing, recent } = data;
  const primary = page?.items[0];
  return (
    <div className="grid min-w-0 gap-5 [overflow-wrap:anywhere]">
      <HomeHeader
        name={firstName}
        subtitle={
          projects.length > 1 && !data.selected
            ? "Decisions and balances across all your projects."
            : "Your project updates and next steps."
        }
      >
        {projects.length > 1 && (
          <select
            aria-label="Filter by project"
            className="min-h-11 w-full max-w-full rounded-lg border bg-card px-3 text-sm font-medium shadow-surface @[560px]:w-60"
            value={data.selected}
            onChange={(e) =>
              navigate(
                e.target.value
                  ? "/portal?project=" + encodeURIComponent(e.target.value)
                  : "/portal",
              )
            }
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </HomeHeader>
      <SourceWarning missing={missing} />
      {primary && <ActionSpotlight row={primary} />}
      {!focus && (
        <Spotlight
          icon={FolderKanban}
          eyebrow="Getting started"
          title="Your first project will appear here"
          action="Contact WebLaud"
          to={"mailto:" + COMPANY.email}
        >
          Your project manager will connect your account when setup is complete. For help, email{" "}
          {COMPANY.email}.
        </Spotlight>
      )}
      {page && page.items.length > 1 && (
        <HomePanel
          title="Also waiting"
          icon={CalendarCheck2}
          to={data.todayLink}
          link={`View all (${page.total})`}
        >
          <TodayRows compact page={{ ...page, unavailable: [], items: page.items.slice(1) }} />
        </HomePanel>
      )}
      {page && page.items.length === 1 && (
        <Link
          to={data.todayLink}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary justify-self-end -my-3"
        >
          View all in Today <ArrowRight size={14} />
        </Link>
      )}
      <div className="grid min-w-0 gap-5 items-start @[800px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {focus && <ProjectSummary project={focus} missing={missing} />}
        <div className="grid min-w-0 gap-5">
          {focus && (
            <HomePanel
              title="Recent work"
              icon={History}
              to={projectPath(focus.id, "activity")}
              link="Activity"
            >
              <div className="divide-y">
                {recent?.map((row) => (
                  <HomeRow
                    key={row.type + row.id}
                    icon={
                      row.type === "file_shared"
                        ? FolderOpen
                        : row.type === "comment_posted"
                          ? MessageCircle
                          : FileText
                    }
                    title={row.excerpt ?? row.title}
                    detail={<LocalTime value={row.at} />}
                    to={row.href}
                  />
                ))}
                {!recent?.length && (
                  <p className="p-5 text-sm text-muted-foreground">
                    {recent
                      ? "Published updates, files and replies will appear here."
                      : "Recent work is unavailable."}
                  </p>
                )}
              </div>
            </HomePanel>
          )}
          <BillingSummary billing={data.billing} missing={missing} />
        </div>
      </div>
      {page && !primary && !page.unavailable.length && (
        <Link
          to={data.todayLink}
          className="inline-flex gap-2 items-center min-h-11 text-sm font-medium text-muted-foreground hover:text-primary"
        >
          <CircleCheckBig size={17} className="text-success-ink" />
          No actions waiting in Today
        </Link>
      )}
    </div>
  );
}
