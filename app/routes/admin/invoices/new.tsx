import { useSearchParams } from "react-router";
import { useState } from "react";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/new";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { parseInvoiceForm } from "~/lib/invoice-form";
import { paymentSetup } from "~/lib/payment-methods";
import type { ClientProject, InvoiceSettings, Organization } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select } from "~/components/ui/select";
import { Checkbox } from "~/components/ui/checkbox";
import { AdminPageHeader } from "~/components/admin/page-header";
import { InvoiceFields } from "~/components/admin/invoice-fields";

export async function loader({ request }: Route.LoaderArgs) {
  const [organizations, projects, settings] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<Organization[]>("/organizations", { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<ClientProject[]>("/client-projects", { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<InvoiceSettings>("/invoice-settings", { accessToken }),
    ),
  ]);
  // Not the settings themselves: this page has no use for the bank details in them.
  return {
    organizations,
    projects,
    defaultTerms: settings.defaultTerms,
    setup: paymentSetup(settings),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const recurring = formData.get("recurring") === "on";
  const number = String(formData.get("number") ?? "").trim();

  const body: Record<string, unknown> = {
    ...parseInvoiceForm(formData),
    organization: String(formData.get("organization") ?? ""),
    project: String(formData.get("project") ?? ""),
    recurring,
  };
  if (number) body.number = number;
  if (recurring) {
    body.recurrenceIntervalDays = Number(formData.get("recurrenceIntervalDays") ?? 30);
  }

  try {
    const created = await callAdminApi(request, (accessToken) =>
      apiFetch<{ _id: string }>("/invoices", { method: "POST", accessToken, body }),
    );
    if (formData.get("fromOnboarding") === "yes")
      throw redirect(`/cpadmin/invoices/${created._id}?from=onboarding`);
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong. Please try again." };
  }

  throw redirect("/cpadmin/invoices");
}

export default function NewInvoice({ loaderData }: Route.ComponentProps) {
  const { organizations, projects, defaultTerms, setup } = loaderData;
  const [params] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";
  const [isRecurring, setIsRecurring] = useState(false);
  const [organizationId, setOrganizationId] = useState(params.get("organization") ?? "");
  const availableProjects = projects.filter(
    ({ organization }) =>
      (typeof organization === "string" ? organization : organization?._id) === organizationId,
  );

  const today = new Date().toISOString().slice(0, 10);
  const in15 = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return (
    <div className="max-w-3xl">
      <AdminPageHeader
        title="New Invoice"
        description="Bill a client for work on a project."
        backTo={
          params.get("from") === "onboarding" && params.get("project")
            ? `/cpadmin/client-projects/${params.get("project")}/onboarding`
            : "/cpadmin/invoices"
        }
      />

      <Form method="post" className="space-y-6">
        {params.get("from") === "onboarding" && (
          <input type="hidden" name="fromOnboarding" value="yes" />
        )}
        <InvoiceFields
          initialType={params.get("type") === "deposit" ? "deposit" : undefined}
          defaults={{ issueDate: today, dueDate: in15, terms: defaultTerms }}
          paymentSetup={setup}
          detailsLead={
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="organization">Organization</Label>
                  <Select
                    id="organization"
                    name="organization"
                    required
                    value={organizationId}
                    onChange={(event) => setOrganizationId(event.target.value)}
                  >
                    <option value="" disabled>
                      Select...
                    </option>
                    {organizations.map((org) => (
                      <option key={org._id} value={org._id}>
                        {org.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="project">Project</Label>
                  <Select
                    key={organizationId}
                    id="project"
                    name="project"
                    required
                    defaultValue={params.get("project") ?? ""}
                    disabled={!availableProjects.length}
                  >
                    <option value="" disabled>
                      {organizationId && !availableProjects.length
                        ? "No projects for this organization"
                        : "Select..."}
                    </option>
                    {availableProjects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="number">Invoice number (optional)</Label>
                <Input
                  id="number"
                  name="number"
                  placeholder="Automatic"
                  pattern="[A-Za-z0-9][A-Za-z0-9\-]{1,29}"
                  title="Letters, digits and hyphens only"
                />
                <p className="text-xs text-muted-foreground">
                  Leave empty for the client's next number. If you invoiced this client before
                  outside the dashboard, type the next one once, such as WL-SN-003, and the sequence
                  continues from there.
                </p>
              </div>
            </>
          }
        >
          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <Checkbox
              name="recurring"
              checked={isRecurring}
              onCheckedChange={(v) => setIsRecurring(v === true)}
            />
            Recurring retainer
          </label>
          {isRecurring && (
            <div className="space-y-2 max-w-[220px]">
              <Label htmlFor="recurrenceIntervalDays">Repeats every (days)</Label>
              <Input
                id="recurrenceIntervalDays"
                name="recurrenceIntervalDays"
                type="number"
                min={1}
                defaultValue={30}
              />
              <p className="text-xs text-muted-foreground">
                A new invoice is generated and sent automatically on this cadence.
              </p>
            </div>
          )}
        </InvoiceFields>

        {actionData?.error && (
          <p role="alert" className="text-danger-ink text-sm">
            {actionData.error}
          </p>
        )}

        <div className="form-actions">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating..." : "Create Invoice"}
          </Button>
        </div>
      </Form>
    </div>
  );
}
