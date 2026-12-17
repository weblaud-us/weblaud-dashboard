import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/project-messages";
import { requirePortalUser } from "~/lib/portal.server";
import { read, segment } from "~/lib/work.server";
import type { Comment, ProjectUpdateItem, UpdateRequestItem } from "~/lib/types";
import { LocalTime } from "~/components/ui/local-time";
import { HomePanel, HomeRow } from "~/components/portal/home-ui";
import { MessagesSquare, MessageCircle, HelpCircle, AtSign, FileText } from "lucide-react";

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requirePortalUser(request);
  const root = "/portal/projects/" + segment(params.id);
  const [discussion, updates, questions] = await Promise.all([
    read<Comment[]>(request, root + "/comments"),
    read<ProjectUpdateItem[]>(request, root + "/updates"),
    read<UpdateRequestItem[]>(request, root + "/update-requests"),
  ]);
  const items = [
    ...discussion
      .filter((c) => !c.internal || user.role !== "user")
      .map((c) => ({
        key: c._id,
        kind: c.mentions?.some((m) => (typeof m === "string" ? m : m._id) === user._id)
          ? "Mentions"
          : "Discussion",
        title: c.body,
        at: c.createdAt,
        status: c.parent ? "Reply" : "Discussion",
        to: root + "/discussion#record-" + c._id,
      })),
    ...updates
      .filter((u) => u.status === "published")
      .map((u) => ({
        key: u._id,
        kind: "Updates",
        title: u.title,
        at: u.publishedAt || u.createdAt,
        status: "Published",
        to: root + "/updates#record-" + u._id,
      })),
    ...questions.map((q) => ({
      key: q._id,
      kind: "Questions",
      title: q.message,
      at: q.answeredAt || q.createdAt,
      status:
        q.status === "open"
          ? "Awaiting project manager"
          : q.status === "answered"
            ? "Answered"
            : "Closed",
      to: root + "/decisions/questions#record-" + q._id,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { items, root };
}
export default function Messages({ loaderData: { items, root } }: Route.ComponentProps) {
  const [filter, choose] = useState("All"),
    [query, search] = useState("");
  const visible = items.filter(
    (r) =>
      (filter === "All" || filter === r.kind) &&
      r.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="grid gap-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h2 className="font-semibold text-xl">Project messages</h2>
        <Link
          to={root + "/decisions/questions#update-request-form"}
          className="text-primary inline-flex min-h-11 items-center"
        >
          Ask a question
        </Link>
      </div>
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label="Search project messages"
          className="min-w-0 flex-1 basis-48 rounded-lg border px-3 min-h-11 bg-card"
          placeholder="Search messages"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          className="rounded-lg border bg-card px-3 min-h-11"
          aria-label="Message type"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          {["All", "Questions", "Discussion", "Mentions", "Updates"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <HomePanel
        title={`Messages (${visible.length})`}
        icon={MessagesSquare}
        to={root + "/discussion"}
        link="Discussion"
      >
        <div className="divide-y">
          {visible.map((r) => (
            <HomeRow
              key={r.key}
              icon={
                r.kind === "Mentions"
                  ? AtSign
                  : r.kind === "Questions"
                    ? HelpCircle
                    : r.kind === "Updates"
                      ? FileText
                      : MessageCircle
              }
              title={<span className="line-clamp-3">{r.title}</span>}
              to={r.to}
              detail={
                <>
                  {r.status} · <LocalTime value={r.at} withTime />
                </>
              }
            />
          ))}
          {!visible.length && (
            <p className="p-5 text-sm text-muted-foreground">No messages in this view.</p>
          )}
        </div>
      </HomePanel>
    </div>
  );
}
