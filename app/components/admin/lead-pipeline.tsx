import { useEffect, useState } from "react";
import { Link, useFetcher, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  CalendarClock,
  Check,
  Inbox,
  SquareKanban,
  MoreHorizontal,
  Trash2,
  UserPlus,
} from "lucide-react";
import type { LeadPipelineFields, LeadStage } from "~/lib/types";
import {
  HEARD_ABOUT_LABEL,
  LEAD_STAGES,
  LEAD_STAGE_LABEL,
  followUpInputValue,
  formatFollowUpDate,
  isFollowUpDue,
  splitName,
} from "~/lib/leads";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";

type ActionResult = { ok: true; message?: string } | { error: string } | null;

/** Pill colours per stage — open stages blue-ish, closed ones green/grey. */
const STAGE_STYLE: Record<LeadStage, string> = {
  new: "bg-primary/15 text-primary-bright border-primary/30",
  contacted: "bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/30",
  call_booked: "bg-amber-500/15 text-warning-ink border-amber-500/30",
  proposal_sent: "bg-orange-500/15 text-warning-ink border-orange-500/30",
  won: "bg-emerald-500/15 text-success-ink border-emerald-500/30",
  lost: "bg-muted text-muted-foreground border-border",
};

export function StagePill({ stage = "new" }: { stage?: LeadStage }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STAGE_STYLE[stage]}`}
    >
      {LEAD_STAGE_LABEL[stage]}
    </span>
  );
}

/**
 * Pipeline stage tabs. Keeps other query params (e.g. the contact page's
 * ?view=spam) but always resets pagination.
 */
export function StageFilter({ active }: { active: LeadStage | null }) {
  const [searchParams] = useSearchParams();
  const hrefFor = (stage: LeadStage | null) => {
    const params = new URLSearchParams(searchParams);
    params.delete("page");
    if (stage) params.set("stage", stage);
    else params.delete("stage");
    const qs = params.toString();
    return qs ? `?${qs}` : "?";
  };

  return (
    <div className="mb-4 flex flex-wrap gap-1">
      {[{ value: null, label: "All stages" }, ...LEAD_STAGES].map((s) => (
        <Link
          key={s.label}
          to={hrefFor(s.value)}
          className={
            "px-2.5 py-1 rounded-md text-xs transition-colors border " +
            (active === s.value
              ? "bg-muted text-foreground border-border"
              : "text-muted-foreground hover:text-foreground border-transparent")
          }
        >
          {s.label}
        </Link>
      ))}
    </div>
  );
}

/** Where the lead came from, compactly — blank when nothing was captured. */
export function LeadSource({ lead }: { lead: LeadPipelineFields }) {
  const a = lead.attribution;
  const utm = [a?.utmSource, a?.utmMedium, a?.utmCampaign].filter(Boolean).join(" / ");
  let referrerHost: string | undefined;
  try {
    referrerHost = a?.referrer ? new URL(a.referrer).host : undefined;
  } catch {
    referrerHost = a?.referrer;
  }

  if (!lead.heardAbout && !utm && !referrerHost && !a?.landingPath) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="space-y-0.5 text-xs">
      {lead.heardAbout && (
        <div className="text-ink-secondary">{HEARD_ABOUT_LABEL[lead.heardAbout]}</div>
      )}
      {utm && <div className="text-muted-foreground">utm: {utm}</div>}
      {referrerHost && <div className="text-muted-foreground">via {referrerHost}</div>}
      {a?.landingPath && (
        <div className="text-muted-foreground truncate max-w-[180px]" title={a.landingPath}>
          landed {a.landingPath}
        </div>
      )}
    </div>
  );
}

/** Stage pill, follow-up date, and the notes excerpt for one lead row. */
export function LeadPipelineSummary({ lead }: { lead: LeadPipelineFields }) {
  const due = isFollowUpDue(lead.nextFollowUpAt);
  return (
    <div className="space-y-1">
      <StagePill stage={lead.stage} />
      {lead.nextFollowUpAt && (
        <div
          className={
            "flex items-center gap-1 text-xs " +
            (due ? "text-danger-ink font-medium" : "text-muted-foreground")
          }
        >
          <CalendarClock className="size-3" />
          {due ? "Due " : ""}
          {formatFollowUpDate(lead.nextFollowUpAt)}
        </div>
      )}
      {lead.stage === "lost" && lead.lostReason && (
        <div className="text-xs text-muted-foreground">{lead.lostReason}</div>
      )}
      {lead.internalNotes && (
        <div
          className="text-xs text-muted-foreground italic line-clamp-2 max-w-[200px]"
          title={lead.internalNotes}
        >
          {lead.internalNotes}
        </div>
      )}
    </div>
  );
}

/** Closes a dialog and toasts once its fetcher reports success. */
function useCloseOnSuccess(
  fetcher: ReturnType<typeof useFetcher<ActionResult>>,
  close: () => void,
  fallbackMessage: string,
) {
  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if ("ok" in fetcher.data) {
      toast.success(fetcher.data.message ?? fallbackMessage);
      close();
    }
  }, [fetcher.state, fetcher.data]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function LeadPipelineDialog({
  lead,
  leadId,
  leadName,
  open,
  onOpenChange,
}: {
  lead: LeadPipelineFields;
  leadId: string;
  leadName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const fetcher = useFetcher<ActionResult>();
  const [stage, setStage] = useState<LeadStage>(lead.stage ?? "new");
  useCloseOnSuccess(fetcher, () => onOpenChange(false), "Lead updated.");

  // Re-sync when reopened on a lead whose stage changed meanwhile.
  useEffect(() => {
    if (open) setStage(lead.stage ?? "new");
  }, [open, lead.stage]);

  const saving = fetcher.state !== "idle";
  const error = fetcher.data && "error" in fetcher.data ? fetcher.data.error : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pipeline — {leadName}</DialogTitle>
          <DialogDescription>
            Only visible to admins. A follow-up date puts this lead in the daily follow-up email on
            that morning.
          </DialogDescription>
        </DialogHeader>

        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="intent" value="pipeline" />
          <input type="hidden" name="id" value={leadId} />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`stage-${leadId}`}>Stage</Label>
              <Select
                id={`stage-${leadId}`}
                name="stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as LeadStage)}
                className="w-full"
              >
                {LEAD_STAGES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`followup-${leadId}`}>Next follow-up</Label>
              <Input
                id={`followup-${leadId}`}
                name="nextFollowUpAt"
                type="date"
                defaultValue={followUpInputValue(lead.nextFollowUpAt)}
              />
            </div>
          </div>

          {stage === "lost" && (
            <div className="space-y-2">
              <Label htmlFor={`lost-${leadId}`}>Why was it lost?</Label>
              <Input
                id={`lost-${leadId}`}
                name="lostReason"
                maxLength={500}
                placeholder="e.g. Budget, went with in-house, no response"
                defaultValue={lead.lostReason}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor={`notes-${leadId}`}>Notes</Label>
            <Textarea
              id={`notes-${leadId}`}
              name="internalNotes"
              maxLength={5000}
              className="h-28"
              placeholder="Call notes, budget, decision makers, next steps…"
              defaultValue={lead.internalNotes}
            />
          </div>

          {error && <p className="text-danger-ink text-sm">{error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}

export function ConvertToClientDialog({
  leadId,
  resume,
  name,
  email,
  company,
  open,
  onOpenChange,
}: {
  leadId: string;
  resume?: { email: string; organizationName: string; organization: string } | null;
  name: string;
  email: string;
  company?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const fetcher = useFetcher<ActionResult>();
  useCloseOnSuccess(fetcher, () => onOpenChange(false), "Client created.");
  const { firstName, lastName } = splitName(name);
  const orgs = useFetcher<{ organizations: { _id: string; name: string; isActive?: boolean }[] }>();
  const [org, setOrg] = useState("");
  useEffect(() => {
    if (open && !resume && !orgs.data && orgs.state === "idle") orgs.load("/cpadmin/organizations");
  }, [open]);
  const existing = orgs.data?.organizations.find((o) => o._id === org);
  const saving = fetcher.state !== "idle";
  const error = fetcher.data && "error" in fetcher.data ? fetcher.data.error : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convert to client</DialogTitle>
          <DialogDescription>
            Select a client or create one. Confirming invites a new administrator by email and marks
            this lead won. Existing administrators keep their current access.
          </DialogDescription>
        </DialogHeader>

        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="intent" value="convert" />
          <input type="hidden" name="id" value={leadId} />

          <div className="space-y-2">
            {resume ? (
              <>
                <p>
                  Resume setup for <strong>{resume.organizationName}</strong>
                </p>
                <input type="hidden" name="organizationName" value={resume.organizationName} />
                <input type="hidden" name="organization" value={resume.organization} />
              </>
            ) : (
              <>
                <Label htmlFor={`existing-${leadId}`}>Organization</Label>
                <Select
                  id={`existing-${leadId}`}
                  name="organization"
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                >
                  <option value="">Create new organization</option>
                  {orgs.data?.organizations
                    .filter((o) => o.isActive !== false)
                    .map((o) => (
                      <option key={o._id} value={o._id}>
                        {o.name}
                      </option>
                    ))}
                </Select>
                {existing ? (
                  <input type="hidden" name="organizationName" value={existing.name} />
                ) : (
                  <>
                    <Label htmlFor={`org-${leadId}`}>Organization name</Label>
                    <Input
                      id={`org-${leadId}`}
                      name="organizationName"
                      required
                      defaultValue={company || name}
                    />
                  </>
                )}
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor={`first-${leadId}`}>First name</Label>
              <Input id={`first-${leadId}`} name="firstName" required defaultValue={firstName} />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`last-${leadId}`}>Last name</Label>
              <Input id={`last-${leadId}`} name="lastName" required defaultValue={lastName} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`email-${leadId}`}>Client administrator email</Label>
            <Input
              id={`email-${leadId}`}
              name="email"
              type="email"
              required
              readOnly={!!resume}
              defaultValue={resume?.email ?? email}
            />
          </div>

          {error && <p className="text-danger-ink text-sm">{error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Confirm invite & continue"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}

/** The two pipeline buttons for a lead row, with their dialogs. */
export function LeadPipelineActions({
  lead,
  leadId,
  resume,
  name,
  email,
  company,
}: {
  lead: LeadPipelineFields;
  leadId: string;
  resume?: { email: string; organizationName: string; organization: string } | null;
  name: string;
  email: string;
  company?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [converting, setConverting] = useState(!!resume);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
        Pipeline
      </Button>
      {lead.stage !== "won" && lead.stage !== "lost" && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConverting(true)}
          title="Create the organization and invite them to the portal"
        >
          <UserPlus className="size-3.5" />
          Convert
        </Button>
      )}
      <LeadPipelineDialog
        lead={lead}
        leadId={leadId}
        leadName={name}
        open={editing}
        onOpenChange={setEditing}
      />
      <ConvertToClientDialog
        leadId={leadId}
        name={name}
        email={email}
        company={company}
        resume={resume}
        open={converting}
        onOpenChange={setConverting}
      />
    </>
  );
}

export type LeadRowIntent = "read" | "not-spam" | "delete";

/**
 * Compact "⋯" menu for a lead row: Pipeline, Convert, Mark read / Not spam,
 * Delete. Menu items only flip state; the dialogs render outside the menu so
 * Radix doesn't fight over focus when one opens from a menu item.
 */
export function LeadRowMenu({
  lead,
  leadId,
  name,
  email,
  company,
  status,
  disabled,
  onIntent,
}: {
  lead: LeadPipelineFields;
  leadId: string;
  name: string;
  email: string;
  company?: string;
  status?: "new" | "read" | "spam";
  disabled?: boolean;
  onIntent: (intent: LeadRowIntent) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [converting, setConverting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isSpam = status === "spam";
  const canConvert = !isSpam && lead.stage !== "won" && lead.stage !== "lost";

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-ink-secondary hover:text-foreground"
            disabled={disabled}
            aria-label={`More actions for ${name}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {!isSpam && (
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <SquareKanban />
              Pipeline…
            </DropdownMenuItem>
          )}
          {canConvert && (
            <DropdownMenuItem onSelect={() => setConverting(true)}>
              <UserPlus />
              Convert to client…
            </DropdownMenuItem>
          )}
          {status === "new" && (
            <DropdownMenuItem onSelect={() => onIntent("read")}>
              <Check />
              Mark read
            </DropdownMenuItem>
          )}
          {isSpam && (
            <DropdownMenuItem onSelect={() => onIntent("not-spam")}>
              <Inbox />
              Not spam
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {!isSpam && (
        <LeadPipelineDialog
          lead={lead}
          leadId={leadId}
          leadName={name}
          open={editing}
          onOpenChange={setEditing}
        />
      )}
      {canConvert && (
        <ConvertToClientDialog
          leadId={leadId}
          name={name}
          email={email}
          company={company}
          open={converting}
          onOpenChange={setConverting}
        />
      )}
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete submission?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the message from {name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => onIntent("delete")}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
