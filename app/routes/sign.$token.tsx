import { useState } from "react";
import { useParams } from "react-router";
import type { Route } from "./+types/sign.$token";
import { apiFetch, ApiError, withClientContext } from "~/lib/api.server";
import type { PublicDocument } from "~/lib/types";
import { DocumentSignForm } from "~/components/portal/document-sign-form";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { LocalTime } from "~/components/ui/local-time";
import { CLIENT_STATUS_LABEL, STATUS_VARIANT } from "~/lib/documents";
import {
  CheckCircle2,
  FileText,
  ExternalLink,
  CalendarClock,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import weblaudLogo from "~/assets/weblaud-logo.svg";

export function meta({ data }: Route.MetaArgs) {
  const title = data?.document
    ? `${data.document.typeLabel}: ${data.document.title} · Weblaud`
    : "Document signing · Weblaud";
  // Never indexable: the URL is the credential.
  return [{ title }, { name: "robots", content: "noindex, nofollow" }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  try {
    const document = await withClientContext(request, () =>
      apiFetch<PublicDocument>(`/public/documents/${params.token}`),
    );
    return { document, gone: null as string | null };
  } catch (err) {
    if (err instanceof Response) throw err;
    // A dead link is the expected case, not an error page: the recipient
    // should be told why (withdrawn, expired, already handled) and who to
    // ask, rather than be shown a 404.
    if (err instanceof ApiError) {
      return { document: null, gone: err.message };
    }
    throw err;
  }
}

export async function action({ request, params }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent") === "decline" ? "decline" : "sign";

  try {
    await withClientContext(request, () =>
      intent === "decline"
        ? apiFetch(`/public/documents/${params.token}/decline`, {
            method: "POST",
            body: {
              name: String(formData.get("name") ?? ""),
              reason: String(formData.get("reason") ?? "") || undefined,
            },
          })
        : apiFetch(`/public/documents/${params.token}/sign`, {
            method: "POST",
            body: {
              name: String(formData.get("name") ?? ""),
              signerTitle: String(formData.get("signerTitle") ?? "") || undefined,
              email: String(formData.get("email") ?? "") || undefined,
              signatureImage:
                String(formData.get("signatureImage") ?? "") || undefined,
              consent: formData.get("consent") === "true",
            },
          }),
    );
    return { ok: true, intent };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message, intent };
    return { error: "Something went wrong. Please try again.", intent };
  }
}

export default function SignDocument({ loaderData }: Route.ComponentProps) {
  const { document, gone } = loaderData;

  return (
    <div className="dark min-h-screen bg-black text-white font-sans">
      <header className="border-b border-white/10 px-4 sm:px-6 py-4">
        <img src={weblaudLogo} alt="Weblaud" className="h-6 w-auto" />
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 sm:py-12">
        {gone || !document ? (
          <LinkUnavailable message={gone} />
        ) : (
          <DocumentView document={document} />
        )}
      </main>

      <footer className="mx-auto w-full max-w-3xl px-4 sm:px-6 pb-10">
        <p className="text-[11px] text-white/30">
          Weblaud LLC · This page is private to you. Signatures are recorded
          with the time, your IP address and a fingerprint of the exact file
          signed.
        </p>
      </footer>
    </div>
  );
}

function LinkUnavailable({ message }: { message: string | null }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center">
      <XCircle className="size-8 text-white/30 mx-auto" />
      <h1 className="mt-3 text-lg font-semibold text-white">
        This signing link is no longer available
      </h1>
      <p className="mt-2 text-sm text-white/50">
        {message ?? "The link has expired or was withdrawn."}
      </p>
      <p className="mt-4 text-sm text-white/40">
        Reply to the email it came from and WebLaud will send a fresh link.
      </p>
    </div>
  );
}

function DocumentView({ document: doc }: { document: PublicDocument }) {
  // Straight from the URL rather than from loaderData: the token is the
  // credential, so it stays out of the serialised payload in the HTML.
  const token = useParams().token ?? "";
  const [showPdf, setShowPdf] = useState(true);
  const signed = doc.status === "client_signed" || doc.status === "accepted";
  const canSign = doc.status === "sent" && !doc.isExpired;
  const label = doc.typeLabel.toLowerCase();

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{doc.typeLabel}</Badge>
          <Badge variant={STATUS_VARIANT[doc.status]}>
            {CLIENT_STATUS_LABEL[doc.status]}
          </Badge>
          {doc.isExpired && doc.status === "sent" && (
            <Badge variant="destructive">Expired</Badge>
          )}
        </div>
        <h1 className="mt-3 text-2xl font-semibold text-white break-words">
          {doc.title}
        </h1>
        <p className="mt-1 text-sm text-white/50">
          Prepared by Weblaud LLC
          {doc.recipientName ? ` for ${doc.recipientName}` : ""} · Version{" "}
          {doc.version}
        </p>
        {doc.validUntil && doc.status === "sent" && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-white/50">
            <CalendarClock className="size-3.5" />
            {doc.isExpired ? "Expired on " : "Valid until "}
            <LocalTime value={doc.validUntil} />
          </p>
        )}
      </div>

      {doc.hasDocument && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
            <p className="inline-flex items-center gap-2 text-sm text-white/70">
              <FileText className="size-4 text-white/40" />
              Read the {label}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowPdf((v) => !v)}
                className="hidden sm:inline-flex"
              >
                {showPdf ? "Hide" : "Show"}
              </Button>
              <a
                href={`/sign/${token}/document`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-[#0A84FF] hover:underline"
              >
                <ExternalLink className="size-3.5" />
                Open PDF
              </a>
            </div>
          </div>
          {/*
            Hidden by default on small screens: an embedded PDF viewer is
            unusable in a phone-width iframe, and every mobile browser opens
            the "Open PDF" link in its own viewer instead.
          */}
          {showPdf && (
            <iframe
              title={`${doc.typeLabel}: ${doc.title}`}
              src={`/sign/${token}/document`}
              className="hidden sm:block w-full h-[70vh] bg-white"
            />
          )}
          <p className="sm:hidden px-4 py-3 text-xs text-white/40">
            Tap “Open PDF” above to read it before signing.
          </p>
        </div>
      )}

      {signed && <SignedState document={doc} token={token} />}

      {doc.status === "declined" && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
          <p className="text-sm text-white">
            This {label} was declined
            {doc.decline ? ` by ${doc.decline.name}` : ""}.
          </p>
          <p className="mt-1 text-xs text-white/50">
            WebLaud has been notified and will follow up.
          </p>
        </div>
      )}

      {canSign && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="size-4 text-[#0A84FF] mt-0.5 shrink-0" />
            <p className="text-xs text-white/50 leading-relaxed">
              You don&apos;t need an account. Your signature is recorded with
              the time, your IP address and a SHA-256 fingerprint of the exact
              file above, so both sides can prove what was agreed.
            </p>
          </div>
          <DocumentSignForm
            documentLabel={label}
            askEmail
            defaultName={doc.recipientName}
            defaultEmail={doc.recipientEmail}
            submitLabel={`Sign this ${label}`}
            idPrefix="public"
          />
        </div>
      )}

      {doc.status === "sent" && doc.isExpired && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
          <p className="text-sm text-white">
            This {label} expired and can no longer be signed.
          </p>
          <p className="mt-1 text-xs text-white/50">
            Reply to the email it came from and WebLaud will re-issue it.
          </p>
        </div>
      )}
    </div>
  );
}

function SignedState({
  document: doc,
  token,
}: {
  document: PublicDocument;
  token: string;
}) {
  const executed = doc.status === "accepted";
  return (
    <div className="rounded-xl border border-[#0A84FF]/25 bg-[#0A84FF]/[0.07] p-5">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="size-5 text-[#0A84FF] mt-0.5 shrink-0" />
        <div>
          <p className="font-medium text-white">
            {executed ? "Signed by both parties" : "Signed — thank you"}
          </p>
          <p className="mt-1 text-sm text-white/60">
            {executed
              ? "This document is fully executed. A copy carrying both signatures is below, and a link to it is in your inbox."
              : "WebLaud countersigns next. You'll get the fully executed copy by email as soon as that's done."}
          </p>
          {doc.acceptance && (
            <p className="mt-2 text-xs text-white/40">
              Signed by {doc.acceptance.name}
              {doc.acceptance.signerTitle ? `, ${doc.acceptance.signerTitle}` : ""} on{" "}
              <LocalTime value={doc.acceptance.acceptedAt} />
            </p>
          )}
          <a
            href={`/sign/${token}/signed`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#0A84FF] hover:underline"
          >
            <ExternalLink className="size-3.5" />
            Download your signed copy
          </a>
        </div>
      </div>
    </div>
  );
}
