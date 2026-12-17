import { useSearchParams } from "react-router";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/new";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { ClientProject, Organization } from "~/lib/types";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABEL } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";

export async function loader({ request }: Route.LoaderArgs) {
  const [organizations, projects] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<Organization[]>("/organizations", { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<ClientProject[]>("/client-projects", { accessToken }),
    ),
  ]);
  return { organizations, projects };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();

  const body = new FormData();
  body.set("title", String(formData.get("title") ?? ""));
  body.set("type", String(formData.get("type") ?? "contract"));
  // The backend requires an organization OR a recipient email, so both are
  // optional here and only forwarded when actually filled in.
  for (const field of [
    "organization",
    "project",
    "validUntil",
    "recipientName",
    "recipientEmail",
  ]) {
    const value = String(formData.get(field) ?? "");
    if (value) body.set(field, value);
  }
  // An unchecked checkbox submits nothing at all, so the "off" case has to be
  // sent explicitly — otherwise it would fall back to the schema default.
  body.set("requiresCountersign", formData.get("requiresCountersign") === "on" ? "true" : "false");

  const document = formData.get("document");
  if (document instanceof File && document.size > 0) {
    body.set("document", document);
  }

  try {
    const created = await callAdminApi(request, (accessToken) =>
      apiFetch<{ _id: string }>("/contracts", { method: "POST", accessToken, body }),
    );
    if (formData.get("fromOnboarding") === "yes")
      throw redirect(`/cpadmin/contracts/${created._id}?from=onboarding`);
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong. Please try again." };
  }

  throw redirect("/cpadmin/contracts");
}

export default function NewContract({ loaderData }: Route.ComponentProps) {
  const { organizations, projects } = loaderData;
  const [params] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div className="max-w-3xl">
      <AdminPageHeader
        title="New document"
        description="Draft a contract, quotation, NDA or proposal for a client to review and sign."
        backTo={
          params.get("from") === "onboarding" && params.get("project")
            ? `/cpadmin/client-projects/${params.get("project")}/onboarding`
            : "/cpadmin/contracts"
        }
      />

      <Form method="post" encType="multipart/form-data" className="space-y-6">
        {params.get("from") === "onboarding" && (
          <input type="hidden" name="fromOnboarding" value="yes" />
        )}
        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="type">Type</Label>
                <Select id="type" name="type" defaultValue="contract">
                  {DOCUMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {DOCUMENT_TYPE_LABEL[type]}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="validUntil">Valid until (optional)</Label>
                <Input id="validUntil" name="validUntil" type="date" />
                <p className="text-xs text-muted-foreground">
                  After this date it can be read but not signed.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input id="title" name="title" required placeholder="Master Service Agreement" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="document">Document (PDF)</Label>
              <Input id="document" name="document" type="file" accept="application/pdf" />
              <p className="text-xs text-muted-foreground">
                Required before it can be sent — you can also upload it later from the edit view.
              </p>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                name="requiresCountersign"
                defaultChecked
                className="mt-0.5 size-4 shrink-0 rounded border-border bg-muted accent-[#0A84FF]"
              />
              <span className="text-sm text-ink-secondary">
                WebLaud countersigns
                <span className="block text-xs text-muted-foreground mt-0.5">
                  The client signs first, then you sign to execute it. Leave this off for a document
                  the client&apos;s signature alone completes.
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Who is it for?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Link an existing client to send it through the portal, or give a recipient email to
              send a signing link to someone with no account yet. At least one is required.
            </p>

            <div className="space-y-2">
              <Label htmlFor="organization">Organization</Label>
              <Select
                id="organization"
                name="organization"
                defaultValue={params.get("organization") ?? ""}
              >
                <option value="">None — send by secure link instead</option>
                {organizations.map((org) => (
                  <option key={org._id} value={org._id}>
                    {org.name}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="project">Project (optional)</Label>
              <Select id="project" name="project" defaultValue={params.get("project") ?? ""}>
                <option value="">None — account-level document</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              <p className="text-xs text-muted-foreground">
                Link a project so its team can see this document in their portal workspace. Leave it
                off for an NDA or a master agreement.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="recipientName">Recipient name (optional)</Label>
                <Input id="recipientName" name="recipientName" placeholder="Cole Patton" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipientEmail">Recipient email</Label>
                <Input
                  id="recipientEmail"
                  name="recipientEmail"
                  type="email"
                  placeholder="cole@example.com"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {actionData?.error && (
          <p role="alert" className="text-danger-ink text-sm">
            {actionData.error}
          </p>
        )}

        <div className="form-actions">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating..." : "Create document"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
