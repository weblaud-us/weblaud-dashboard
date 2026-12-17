import { Link, useFetcher, useParams } from "react-router";
import {
  AtSign,
  CheckCircle2,
  ClipboardCheck,
  FileSignature,
  GitPullRequestArrow,
  MessageCircleQuestion,
  ReceiptText,
  Tag,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { AttentionGroup, AttentionItem, PortalAttentionSummary } from "~/lib/types";
import { cn } from "~/lib/utils";

type GroupKey = Exclude<keyof PortalAttentionSummary, "total">;

/** Display order: things only the reader can unblock first, money next, staff work last. */
const GROUPS: { key: GroupKey; label: string; icon: LucideIcon; tone?: "warn" }[] = [
  { key: "contractsAwaitingSignature", label: "Contracts to sign", icon: FileSignature },
  { key: "pendingApprovals", label: "Approvals pending", icon: ClipboardCheck },
  { key: "changeRequestsAwaitingDecision", label: "Quotes to decide", icon: GitPullRequestArrow },
  { key: "overdueInvoices", label: "Invoices overdue", icon: TriangleAlert, tone: "warn" },
  { key: "unpaidInvoices", label: "Invoices to pay", icon: ReceiptText },
  { key: "unreadMentions", label: "Mentions", icon: AtSign },
  { key: "changeRequestsAwaitingQuote", label: "Requests to price", icon: Tag },
  { key: "openUpdateRequests", label: "Questions to answer", icon: MessageCircleQuestion },
  { key: "updatesPendingReview", label: "Updates to review", icon: ClipboardCheck },
];

function InboxItem({ item, isMention }: { item: AttentionItem; isMention: boolean }) {
  // The layout route owns the mark-read action; posting to /portal (no
  // ?index) targets it from anywhere in the portal.
  const fetcher = useFetcher();
  const markRead = () => {
    if (isMention) {
      fetcher.submit({ intent: "mark-read", id: item._id }, { method: "post", action: "/portal" });
    }
  };

  const text = (
    <>
      <span className="text-ink-secondary">{item.title}</span>{" "}
      <span className="text-muted-foreground">· {item.meta}</span>
    </>
  );

  return item.link ? (
    <Link
      to={item.link}
      onClick={markRead}
      className="block rounded-md px-2 -mx-2 py-2.5 min-h-11 text-sm hover:bg-accent transition-colors"
    >
      {text}
    </Link>
  ) : (
    <p className="py-2 text-sm">{text}</p>
  );
}

function Group({
  label,
  icon: Icon,
  group,
  tone,
  isMention,
}: {
  label: string;
  icon: LucideIcon;
  group: AttentionGroup;
  tone?: "warn";
  isMention: boolean;
}) {
  const { id } = useParams();
  return (
    <div className="rounded-lg border bg-card p-4 shadow-surface min-w-0">
      <div className="flex items-center gap-2 mb-2">
        <Icon
          className={cn("size-4 shrink-0", tone === "warn" ? "text-warning-ink" : "text-primary")}
        />
        <p className="text-sm font-medium text-foreground">
          {label}
          <span className="ml-1.5 text-muted-foreground font-normal">{group.count}</span>
        </p>
      </div>
      <div className="space-y-0.5">
        {group.items.map((item) => (
          <InboxItem key={item._id} item={item} isMention={isMention} />
        ))}
        {group.count > group.items.length && (
          <Link
            className="pt-1 text-xs font-medium text-primary"
            to={id ? "/portal/today?project=" + id : "/portal/today"}
          >
            View all actions
          </Link>
        )}
      </div>
    </div>
  );
}

/**
 * "Needs your input" — everything waiting on the reader, each item linking
 * straight to where it's acted on. Used on the portal dashboard (all
 * projects) and on a project's Overview (`compact`, one project).
 */
export function ActionInbox({
  summary,
  compact = false,
  title = "Needs your input",
}: {
  summary: PortalAttentionSummary;
  compact?: boolean;
  title?: string;
}) {
  const groups = GROUPS.filter(({ key }) => (summary[key]?.count ?? 0) > 0);

  if (groups.length === 0) {
    return (
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-xl border border-border bg-card shadow-surface text-sm text-muted-foreground",
          compact ? "p-4" : "mb-8 p-5",
        )}
      >
        <CheckCircle2 className="size-4 text-success-ink shrink-0" />
        You're all caught up.
      </div>
    );
  }

  return (
    <section
      aria-label={title}
      className={cn(
        "rounded-xl border border-primary/20 bg-accent/60",
        compact ? "p-4" : "mb-8 p-5",
      )}
    >
      <h2 className="text-base font-semibold text-foreground mb-4">
        {title}
        <span className="ml-2 inline-flex min-w-[20px] h-5 items-center justify-center rounded-full bg-primary/20 px-1.5 text-xs font-semibold text-primary">
          {summary.total}
        </span>
      </h2>
      <div
        className={cn(
          "grid grid-cols-1 gap-3",
          !compact && "grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))]",
        )}
      >
        {groups.map(({ key, label, icon, tone }) => (
          <Group
            key={key}
            label={label}
            icon={icon}
            tone={tone}
            group={summary[key] as AttentionGroup}
            isMention={key === "unreadMentions"}
          />
        ))}
      </div>
    </section>
  );
}
