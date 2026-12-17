import {useSearchParams} from "react-router";
import { useEffect, useState } from "react";
import { Link, useFetcher } from "react-router";
import { toast } from "sonner";
import type { Route } from "./+types/$id";
import { apiFetch, ApiError, resolveMediaUrl } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { Contract, ContractAcceptance, Organization } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";
import { LocalTime } from "~/components/ui/local-time";
import { DocumentSignForm } from "~/components/portal/document-sign-form";
import {
  ADMIN_STATUS_LABEL,
  STATUS_VARIANT,
  documentTypeLabel,
  hasSignedCopy,
} from "~/lib/documents";
import { Award, Pencil, FileCheck2, Send, Link2, Eye } from "lucide-react";

export async function loader({ request, params }: Route.LoaderArgs) {
  const contract = await callAdminApi(request, (accessToken) =>
    apiFetch<Contract>(`/contracts/${params.id}`, { accessToken }),
  );
  // Signature art is stored as a media ref — resolve it here in the loader
  // (server-side), never in the component, like every other media URL.
  const signatureImage = contract.acceptance?.signatureImage
    ? resolveMediaUrl(contract.acceptance.signatureImage)
    : undefined;
  const countersignatureImage = contract.countersignature?.signatureImage
    ? resolveMediaUrl(contract.countersignature.signatureImage)
    : undefined;
  return { contract, signatureImage, countersignatureImage };
}

export async function action({ request, params }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));
  const id = params.id;

  try {
    if (intent === "send-portal") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/contracts/${id}/send`, {
          method: "POST",
          accessToken,
          body: { mode: "portal" },
        }),
      );
    } else if (intent === "send-link" || intent === "resend-link") {
      const path = intent === "send-link" ? "send" : "resend-link";
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/contracts/${id}/${path}`, {
          method: "POST",
          accessToken,
          body: {
            mode: "link",
            recipientName: String(formData.get("recipientName") ?? "") || undefined,
            recipientEmail: String(formData.get("recipientEmail") ?? ""),
          },
        }),
      );
    } else if (intent === "sign") {
      // The admin side of the sign-off block — see ContractService.countersign.
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/contracts/${id}/countersign`, {
          method: "POST",
          accessToken,
          body: {
            name: String(formData.get("name") ?? ""),
            signerTitle: String(formData.get("signerTitle") ?? "") || undefined,
            signatureImage: String(formData.get("signatureImage") ?? "") || undefined,
            consent: formData.get("consent") === "true",
          },
        }),
      );
    }
    return { ok: true, intent };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message, intent };
    return { error: "Something went wrong.", intent };
  }
}

export default function ContractDetail({ loaderData }: Route.ComponentProps) {
  const [query]=useSearchParams();
  const { contract, signatureImage, countersignatureImage } = loaderData;
  const org = contract.organization as Organization | undefined;
  const project = typeof contract.project === "object" ? contract.project : undefined;
  const typeLabel = documentTypeLabel(contract.type);

  return (
    <div className="max-w-5xl">
      <AdminPageHeader
        title={contract.title}
        description={
          typeof org === "object" && org?.name
            ? `${typeLabel} · ${org.name}`
            : `${typeLabel} · ${contract.recipient?.email ?? "No client linked"}`
        }
        backTo={query.get("from")==="onboarding"&&project?._id?`/cpadmin/client-projects/${project._id}/onboarding`:"/cpadmin/contracts"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_VARIANT[contract.status]}>
              {ADMIN_STATUS_LABEL[contract.status]}
            </Badge>
            {hasSignedCopy(contract) && (
              <Button asChild variant="outline" size="sm">
                <Link to={`/cpadmin/contracts/${contract._id}/signed`}>
                  <FileCheck2 className="size-3.5" />
                  Signed copy
                </Link>
              </Button>
            )}
            {contract.status === "accepted" && (
              <Button asChild variant="outline" size="sm">
                <Link to={`/cpadmin/contracts/${contract._id}/certificate`}>
                  <Award className="size-3.5" />
                  Certificate
                </Link>
              </Button>
            )}
            {contract.status === "draft" && (
              <Button asChild variant="outline" size="sm">
                <Link to={`/cpadmin/contracts/${contract._id}/edit`}>
                  <Pencil className="size-3.5" />
                  Edit
                </Link>
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <div className="lg:col-span-2 space-y-6">
          {contract.status === "draft" && <SendPanel contract={contract} />}
          {contract.status === "client_signed" && (
            <CountersignPanel contract={contract} />
          )}
          {contract.status === "sent" && contract.recipient?.email && (
            <ResendPanel contract={contract} />
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{typeLabel}</CardTitle>
              <CardDescription>What is on file for this client.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <Row label="Organization">
                  {typeof org === "object" && org?._id ? (
                    <Link
                      to={`/cpadmin/organizations/${org._id}`}
                      className="text-primary hover:underline"
                    >
                      {org.name}
                    </Link>
                  ) : (
                    "— not linked to an organization"
                  )}
                </Row>
                <Row label="Project">
                  {project ? (
                    <Link
                      to={`/cpadmin/client-projects/${project._id}`}
                      className="text-primary hover:underline"
                    >
                      {project.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </Row>
                <Row label="Version">v{contract.version}</Row>
                {contract.validUntil && (
                  <Row label="Valid until">
                    <LocalTime value={contract.validUntil} />
                    {contract.isExpired && (
                      <Badge variant="destructive" className="ml-2">
                        Expired
                      </Badge>
                    )}
                  </Row>
                )}
                <Row label="Countersigned by WebLaud">
                  {contract.requiresCountersign ? "Yes" : "No"}
                </Row>
                {contract.recipient?.email && (
                  <Row label="Sent to">
                    {contract.recipient.name
                      ? `${contract.recipient.name} · ${contract.recipient.email}`
                      : contract.recipient.email}
                  </Row>
                )}
                <Row label="Document">
                  {contract.documentUrl || contract.hasDocument ? (
                    <Link
                      to={`/cpadmin/contracts/${contract._id}/document`}
                      className="text-primary hover:underline"
                    >
                      Download
                    </Link>
                  ) : (
                    "—"
                  )}
                </Row>
                {contract.documentSha256 && (
                  <div className="pt-3 border-t border-border">
                    <dt className="text-muted-foreground mb-1">SHA-256 of the sent file</dt>
                    <dd className="text-muted-foreground text-xs break-all font-mono">
                      {contract.documentSha256}
                    </dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Signatures</CardTitle>
              <CardDescription>Who signed, when, and from where.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <SignatureBlock
                heading="Client"
                record={contract.acceptance}
                image={signatureImage}
                emptyText={
                  contract.status === "void"
                    ? "Voided before it was signed."
                    : contract.status === "declined"
                      ? "Declined by the client."
                      : "Not signed yet."
                }
              />
              {(contract.requiresCountersign || contract.countersignature) && (
                <div className="pt-6 border-t border-border">
                  <SignatureBlock
                    heading="WebLaud LLC"
                    record={contract.countersignature}
                    image={countersignatureImage}
                    emptyText="Not countersigned yet."
                  />
                </div>
              )}
              {contract.decline && (
                <div className="pt-6 border-t border-border">
                  <p className="text-sm font-medium text-foreground">Declined</p>
                  <p className="text-sm text-ink-secondary mt-1">
                    {contract.decline.name} on{" "}
                    <LocalTime value={contract.decline.declinedAt} withTime />
                  </p>
                  {contract.decline.reason && (
                    <p className="mt-2 rounded-xl border border-border bg-card shadow-surface p-3 text-sm text-ink-secondary">
                      {contract.decline.reason}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <Row label="Created">
                  <LocalTime value={contract.createdAt} />
                </Row>
                {contract.sentAt && (
                  <Row label="Sent">
                    <LocalTime value={contract.sentAt} />
                  </Row>
                )}
                {contract.firstViewedAt && (
                  <Row label="First opened">
                    <LocalTime value={contract.firstViewedAt} />
                  </Row>
                )}
                {contract.acceptance && (
                  <Row label="Client signed">
                    <LocalTime value={contract.acceptance.acceptedAt} />
                  </Row>
                )}
                {contract.countersignature && (
                  <Row label="Countersigned">
                    <LocalTime value={contract.countersignature.acceptedAt} />
                  </Row>
                )}
                {contract.decline && (
                  <Row label="Declined">
                    <LocalTime value={contract.decline.declinedAt} />
                  </Row>
                )}
                <Row label="Updated">
                  <LocalTime value={contract.updatedAt} />
                </Row>
              </dl>

              {typeof contract.viewCount === "number" && contract.viewCount > 0 && (
                <p className="mt-3 pt-3 border-t border-border inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Eye className="size-3.5" />
                  Opened {contract.viewCount} time
                  {contract.viewCount === 1 ? "" : "s"}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="mt-6">
        <Link
          to="/cpadmin/contracts"
          className="text-xs text-muted-foreground hover:text-ink-secondary transition-colors"
        >
          ← Back to documents
        </Link>
      </p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-foreground text-right">{children}</dd>
    </div>
  );
}

function SignatureBlock({
  heading,
  record,
  image,
  emptyText,
}: {
  heading: string;
  record?: ContractAcceptance;
  image?: string;
  emptyText: string;
}) {
  if (!record) {
    return (
      <div>
        <p className="text-sm font-medium text-foreground">{heading}</p>
        <p className="text-sm text-muted-foreground mt-1">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm font-medium text-foreground">{heading}</p>
      {image && (
        <div className="rounded-lg border border-border bg-muted p-4 max-w-xs">
          <img src={image} alt={`${record.name}'s signature`} className="max-h-24" />
        </div>
      )}
      <dl className="space-y-3 text-sm">
        <Row label="Signed by">
          {record.name}
          {record.signerTitle ? `, ${record.signerTitle}` : ""}
        </Row>
        {record.email && <Row label="Email">{record.email}</Row>}
        <Row label="Signed at">
          <LocalTime value={record.acceptedAt} withTime />
        </Row>
        <Row label="Signed via">
          {record.via === "link" ? "Secure email link" : "Client portal"}
        </Row>
        <Row label="IP address">
          <span className="font-mono text-xs">{record.ip}</span>
        </Row>
        <div className="pt-3 border-t border-border">
          <dt className="text-muted-foreground mb-1">User agent</dt>
          <dd className="text-muted-foreground text-xs break-all">{record.userAgent}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Draft → sent, by whichever route suits this client. */
function SendPanel({ contract }: { contract: Contract }) {
  const fetcher = useFetcher<{ ok?: boolean; error?: string }>();
  const busy = fetcher.state !== "idle";
  const [mode, setMode] = useState<"portal" | "link">(
    // A document with no organization can only go out as a link, so don't
    // offer a choice that would just 400.
    contract.organization ? "portal" : "link",
  );
  const typeLabel = documentTypeLabel(contract.type).toLowerCase();

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) toast.success("Sent.");
    else if (fetcher.data.error) toast.error(fetcher.data.error);
  }, [fetcher.state, fetcher.data]);

  const canUsePortal = !!contract.organization;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Send this {typeLabel}</CardTitle>
        <CardDescription>
          {contract.hasDocument || contract.documentUrl
            ? "The file is hashed as it goes out, so any later change to it invalidates a signature."
            : "Upload the document first — a document can't be sent without one."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <ModeTab
            active={mode === "portal"}
            disabled={!canUsePortal}
            onClick={() => setMode("portal")}
          >
            <Send className="size-3.5" />
            To the client portal
          </ModeTab>
          <ModeTab active={mode === "link"} onClick={() => setMode("link")}>
            <Link2 className="size-3.5" />
            By secure email link
          </ModeTab>
        </div>

        {mode === "portal" ? (
          <fetcher.Form method="post" className="space-y-3">
            <input type="hidden" name="intent" value="send-portal" />
            <p className="text-sm text-muted-foreground">
              Notifies the client admins on this organization. They sign in the
              portal, where the document also appears under Documents.
            </p>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending..." : "Send to portal"}
            </Button>
          </fetcher.Form>
        ) : (
          <fetcher.Form method="post" className="space-y-3">
            <input type="hidden" name="intent" value="send-link" />
            <p className="text-sm text-muted-foreground">
              Emails a private signing link. The recipient needs no account —
              use this for a prospect who isn&apos;t in the portal yet.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 max-w-xl">
              <div className="space-y-2">
                <Label htmlFor="recipientName">Recipient name</Label>
                <Input
                  id="recipientName"
                  name="recipientName"
                  defaultValue={contract.recipient?.name}
                  placeholder="Cole Patton"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipientEmail">Recipient email</Label>
                <Input
                  id="recipientEmail"
                  name="recipientEmail"
                  type="email"
                  required
                  defaultValue={contract.recipient?.email}
                  placeholder="cole@example.com"
                />
              </div>
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? "Sending..." : "Email signing link"}
            </Button>
          </fetcher.Form>
        )}
      </CardContent>
    </Card>
  );
}

/** A sent link can be rotated — for one that expired, or that the recipient lost. */
function ResendPanel({ contract }: { contract: Contract }) {
  const fetcher = useFetcher<{ ok?: boolean; error?: string }>();
  const busy = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.state !== "idle" || !fetcher.data) return;
    if (fetcher.data.ok) toast.success("A fresh link is on its way.");
    else if (fetcher.data.error) toast.error(fetcher.data.error);
  }, [fetcher.state, fetcher.data]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Signing link</CardTitle>
        <CardDescription>
          Sent to {contract.recipient?.email}. Resending issues a new link and
          kills the old one.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <fetcher.Form method="post" className="space-y-3">
          <input type="hidden" name="intent" value="resend-link" />
          <input type="hidden" name="recipientName" value={contract.recipient?.name ?? ""} />
          <div className="space-y-2 max-w-sm">
            <Label htmlFor="resend-email">Send to</Label>
            <Input
              id="resend-email"
              name="recipientEmail"
              type="email"
              required
              defaultValue={contract.recipient?.email}
            />
          </div>
          <Button type="submit" variant="outline" disabled={busy}>
            {busy ? "Sending..." : "Resend signing link"}
          </Button>
        </fetcher.Form>
      </CardContent>
    </Card>
  );
}

function CountersignPanel({ contract }: { contract: Contract }) {
  const typeLabel = documentTypeLabel(contract.type).toLowerCase();

  return (
    <Card className="border-primary/25 bg-primary/[0.05]">
      <CardHeader>
        <CardTitle className="text-base">Countersign for WebLaud LLC</CardTitle>
        <CardDescription>
          {contract.acceptance?.name} signed on{" "}
          <LocalTime value={contract.acceptance?.acceptedAt ?? ""} withTime />.
          Your signature makes this {typeLabel} fully executed and sends both
          sides the signed copy.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DocumentSignForm
          documentLabel={typeLabel}
          allowDecline={false}
          submitLabel="Countersign"
          idPrefix="countersign"
          consentLabel={`I am authorised to sign for WebLaud LLC, and I agree that typing my name is my electronic signature on this ${typeLabel}.`}
        />
      </CardContent>
    </Card>
  );
}

function ModeTab({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={disabled ? "This document has no organization linked" : undefined}
      className={
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed " +
        (active
          ? "border-primary/40 bg-primary/15 text-foreground"
          : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground")
      }
    >
      {children}
    </button>
  );
}
