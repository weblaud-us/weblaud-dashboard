import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { SignaturePad } from "~/components/portal/signature-pad";

interface FetcherResult {
  ok?: boolean;
  error?: string;
  intent?: "sign" | "decline";
}

/**
 * The one signing form in the product, shared by the portal's documents page,
 * a project's Documents tab, the admin countersign panel and the public
 * /sign/:token page.
 *
 * Signing is a legal act, so everything it records is collected in one place:
 * the typed legal name (the signature of record), an optional job title, an
 * optional drawn signature, and an explicit consent tick — a signature is
 * only evidence of agreement if the signer was told that's what it is, which
 * is why the backend rejects the request without it rather than defaulting
 * it true (AcceptContractDto.consent).
 *
 * `action` is left to the caller so the same component can post to a portal
 * route, an admin route or a public one.
 */
export function DocumentSignForm({
  action,
  documentId,
  documentLabel,
  submitLabel = "Sign & accept",
  consentLabel,
  allowDecline = true,
  askEmail = false,
  defaultName,
  defaultEmail,
  idPrefix = "sign",
}: {
  action?: string;
  /** Posted as `id` — omitted on routes where the document comes from the URL. */
  documentId?: string;
  /** Lower-case noun used in the prose, e.g. "quotation". */
  documentLabel: string;
  submitLabel?: string;
  consentLabel?: string;
  allowDecline?: boolean;
  /** Link signers have no account, so their address is asked for here. */
  askEmail?: boolean;
  defaultName?: string;
  defaultEmail?: string;
  /** Keeps input ids unique when several forms share a page. */
  idPrefix?: string;
}) {
  const fetcher = useFetcher<FetcherResult>();
  const [declining, setDeclining] = useState(false);
  const busy = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) {
      // Deliberately vague about email: a document still awaiting WebLaud's
      // countersignature sends nothing yet (ContractService.notifyExecuted),
      // and the page itself says what happens next.
      toast.success(
        fetcher.data.intent === "decline"
          ? "Declined. WebLaud has been notified."
          : "Signed — thank you.",
      );
      setDeclining(false);
    } else if (fetcher.data.error) {
      toast.error(fetcher.data.error);
    }
  }, [fetcher.state, fetcher.data]);

  if (declining) {
    return (
      <fetcher.Form
        method="post"
        action={action}
        className="mt-4 pt-4 border-t border-white/10 space-y-3"
      >
        <input type="hidden" name="intent" value="decline" />
        {documentId && <input type="hidden" name="id" value={documentId} />}

        <div>
          <p className="text-sm font-medium text-white dashboard:text-foreground">
            Decline this {documentLabel}
          </p>
          <p className="text-xs text-white/40 dashboard:text-muted-foreground mt-0.5">
            WebLaud is notified straight away. A declined {documentLabel} is
            re-issued rather than re-opened, so you can&apos;t undo this.
          </p>
        </div>

        <div className="space-y-2 max-w-sm">
          <Label htmlFor={`${idPrefix}-decline-name`}>Your full name</Label>
          <Input
            id={`${idPrefix}-decline-name`}
            name="name"
            required
            defaultValue={defaultName}
            placeholder="Alex Client"
          />
        </div>

        <div className="space-y-2 max-w-lg">
          <Label htmlFor={`${idPrefix}-reason`}>
            Reason <span className="text-white/40 dashboard:text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id={`${idPrefix}-reason`}
            name="reason"
            rows={3}
            placeholder="What would need to change?"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="destructive" disabled={busy}>
            {busy ? "Sending..." : `Decline ${documentLabel}`}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setDeclining(false)}
            disabled={busy}
          >
            Back
          </Button>
        </div>
      </fetcher.Form>
    );
  }

  return (
    <fetcher.Form
      method="post"
      action={action}
      className="mt-4 pt-4 border-t border-white/10 space-y-3"
    >
      <input type="hidden" name="intent" value="sign" />
      {documentId && <input type="hidden" name="id" value={documentId} />}

      <p className="text-sm font-medium text-white dashboard:text-foreground">Sign this {documentLabel}</p>

      <div className="grid gap-3 sm:grid-cols-2 max-w-xl">
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-name`}>Full legal name</Label>
          <Input
            id={`${idPrefix}-name`}
            name="name"
            required
            autoComplete="name"
            defaultValue={defaultName}
            placeholder="Alex Client"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-title`}>
            Title <span className="text-white/40 dashboard:text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id={`${idPrefix}-title`}
            name="signerTitle"
            autoComplete="organization-title"
            placeholder="Managing Director"
          />
        </div>
      </div>

      {askEmail && (
        <div className="space-y-2 max-w-sm">
          <Label htmlFor={`${idPrefix}-email`}>Email</Label>
          <Input
            id={`${idPrefix}-email`}
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={defaultEmail}
            placeholder="you@company.com"
          />
          <p className="text-[11px] text-white/40 dashboard:text-muted-foreground">
            Where your signed copy is sent.
          </p>
        </div>
      )}

      <SignaturePad name="signatureImage" />

      {/*
        A native checkbox, not the Radix one: this form posts as a plain
        multipart body with no client-side state, and `required` here gives
        the browser's own blocking validation before anything is sent.
      */}
      <label className="flex items-start gap-2.5 max-w-xl cursor-pointer">
        <input
          type="checkbox"
          name="consent"
          value="true"
          required
          className="mt-0.5 size-4 shrink-0 rounded border-white/20 bg-white/5 accent-[#0A84FF]"
        />
        <span className="text-xs text-white/60 dashboard:text-ink-secondary leading-relaxed">
          {consentLabel ??
            `I agree that typing my name above is my electronic signature, and that signing this ${documentLabel} electronically is legally binding.`}
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Signing..." : submitLabel}
        </Button>
        {allowDecline && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => setDeclining(true)}
            disabled={busy}
          >
            Decline
          </Button>
        )}
      </div>
    </fetcher.Form>
  );
}
