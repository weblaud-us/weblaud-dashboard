import { Form, Link, redirect, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/edit";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { ClientProject, Contract, Organization } from "~/lib/types";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABEL } from "~/lib/types";
import { ADMIN_STATUS_LABEL, STATUS_VARIANT, documentTypeLabel } from "~/lib/documents";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent } from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";
import { FileText } from "lucide-react";

export async function loader({ request, params }: Route.LoaderArgs) {
  const [contract, organizations, projects] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<Contract>(`/contracts/${params.id}`, { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<Organization[]>("/organizations", { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<ClientProject[]>("/client-projects", { accessToken }),
    ),
  ]);
  return { contract, organizations, projects };
}

export async function action({ request, params }: Route.ActionArgs) {
  const formData = await request.formData();

  const body = new FormData();
  body.set("title", String(formData.get("title") ?? ""));
  body.set("type", String(formData.get("type") ?? "contract"));
  for (const field of ["project", "validUntil", "recipientName", "recipientEmail"]) {
    const value = String(formData.get(field) ?? "");
    if (value) body.set(field, value);
  }
  // An unchecked checkbox submits nothing, so "off" has to be sent explicitly.
  body.set("requiresCountersign", formData.get("requiresCountersign") === "on" ? "true" : "false");

  const document = formData.get("document");
  if (document instanceof File && document.size > 0) {
    body.set("document", document);
  }

  try {
    await callAdminApi(request, (accessToken) =>
      apiFetch(`/contracts/${params.id}`, { method: "PATCH", accessToken, body }),
    );
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong. Please try again." };
  }

  throw redirect(`/cpadmin/contracts/${params.id}`);
}

export default function EditContract({ loaderData }: Route.ComponentProps) {
  const { contract, projects } = loaderData;
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const org = contract.organization as Organization | undefined;
  // Signing is a legal event, so anything the client has already signed is
  // frozen — the backend refuses the edit too (ContractService.update).
  const isLocked = contract.status === "accepted" || contract.status === "client_signed";
  const typeLabel = documentTypeLabel(contract.type).toLowerCase();

  return (
    <div className="max-w-3xl">
      <AdminPageHeader
        title={`Edit ${typeLabel}`}
        description={
          typeof org === "object" && org?.name ? org.name : contract.title
        }
        backTo={`/cpadmin/contracts/${contract._id}`}
        actions={
          <Badge variant={STATUS_VARIANT[contract.status]}>
            {ADMIN_STATUS_LABEL[contract.status]}
          </Badge>
        }
      />

      {isLocked ? (
        <Card>
          <CardContent className="pt-6 space-y-3">
            <p className="text-sm text-ink-secondary">
              This {typeLabel} has been signed and can no longer be edited — the
              signature record is permanent. Void it and draft a new version
              instead.
            </p>
            {contract.status === "accepted" && (
              <a
                href={`/cpadmin/contracts/${contract._id}/certificate`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <FileText className="size-3.5" />
                View certificate of acceptance
              </a>
            )}
          </CardContent>
        </Card>
      ) : (
        <Form method="post" encType="multipart/form-data" className="space-y-6">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="type">Type</Label>
                  <Select id="type" name="type" defaultValue={contract.type ?? "contract"}>
                    {DOCUMENT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {DOCUMENT_TYPE_LABEL[type]}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="validUntil">Valid until (optional)</Label>
                  <Input
                    id="validUntil"
                    name="validUntil"
                    type="date"
                    defaultValue={contract.validUntil?.slice(0, 10)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input id="title" name="title" required defaultValue={contract.title} />
              </div>

              <div className="space-y-2">
                <Label>Organization</Label>
                <p className="text-sm text-muted-foreground px-1">
                  {typeof org === "object" && org?.name ? org.name : "None"} (fixed once
                  created)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="project">Project (optional)</Label>
                <Select
                  id="project"
                  name="project"
                  defaultValue={
                    typeof contract.project === "object"
                      ? contract.project._id
                      : (contract.project ?? "")
                  }
                >
                  <option value="">None — account-level document</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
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
                    defaultValue={contract.recipient?.email}
                    placeholder="cole@example.com"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  name="requiresCountersign"
                  defaultChecked={contract.requiresCountersign ?? false}
                  className="mt-0.5 size-4 shrink-0 rounded border-border bg-muted accent-[#0A84FF]"
                />
                <span className="text-sm text-ink-secondary">
                  WebLaud countersigns
                  <span className="block text-xs text-muted-foreground mt-0.5">
                    The client signs first, then you sign to execute it.
                  </span>
                </span>
              </label>

              <div className="space-y-2">
                <Label htmlFor="document">Document (PDF)</Label>
                <Input id="document" name="document" type="file" accept="application/pdf" />
                <p className="text-xs text-muted-foreground">
                  {contract.hasDocument || contract.documentUrl
                    ? "Uploading a new file replaces the current one and bumps the version."
                    : "No document uploaded yet — required before this can be sent."}
                </p>
              </div>
            </CardContent>
          </Card>

          {actionData?.error && <p role="alert" className="text-danger-ink text-sm">{actionData.error}</p>}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </Form>
      )}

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
