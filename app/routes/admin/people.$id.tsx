import { EmploymentPanel } from "~/components/admin/employment";
import { requireAdminUser } from "~/lib/session.server";
import { read, field, send, segment, context } from "~/lib/work.server";
import type { Profile } from "~/lib/work";
import { Link } from "react-router";
import type { Route } from "./+types/people.$id";
import { apiFetch } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type {
  EmailPreferences,
  Organization,
  OrgRole,
  PlatformRole,
  PortalUser,
} from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { AdminPageHeader } from "~/components/admin/page-header";

export async function loader({ request, params }: Route.LoaderArgs) {
  const [person, organizations] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<PortalUser>(`/users/${params.id}`, { accessToken }),
    ),
    // GET /users/:id may return the organization as a bare id — keep the
    // org list around to resolve a name for the link either way.
    callAdminApi(request, (accessToken) =>
      apiFetch<Organization[]>("/organizations", { accessToken }),
    ),
  ]);
  const admin = await requireAdminUser(request);
  const eligible = ["admin", "manager", "employee"].includes(person.role);
  const employment = eligible
    ? await read<{ profile: Profile | null }>(
        request,
        "/users/" + segment(params.id) + "/employment",
      )
    : null;
  return {
    person,
    organizations,
    employment,
    canGrant: !!admin.isPartner && admin._id !== person._id,
    today: (await context(request)).today,
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const f = await request.formData(),
    id = segment(params.id),
    act = field(f, "action");
  if (act === "partner")
    return send(request, "PATCH", "/finance/access/" + id, {
      isPartner: field(f, "grant") === "true",
    });
  const salary = f.has("package")
    ? {
        basic: Number(field(f, "basic")),
        houseRent: Number(field(f, "houseRent")),
        otherBenefits: Number(field(f, "otherBenefits")),
      }
    : null;
  const terms = f.has("terms")
    ? {
        effectiveMonth: field(f, "effectiveMonth"),
        employmentType: field(f, "employmentType"),
        salary,
      }
    : undefined;
  return send(request, "PUT", "/users/" + id + "/employment", {
    startDate: field(f, "startDate"),
    endDate: field(f, "endDate") || null,
    firstPayrollMonth: field(f, "firstPayrollMonth"),
    revision: Number(field(f, "revision")),
    terms,
    preview: act === "preview",
  });
}
const ROLE_LABEL: Record<PlatformRole, string> = {
  employee: "Employee",
  admin: "Admin",
  manager: "Staff (PM / team)",
  editor: "Editor",
  user: "Client",
};

const ORG_ROLE_LABEL: Record<OrgRole, string> = {
  client_admin: "Client admin",
  client_viewer: "Client viewer",
};

const EMAIL_PREF_LABEL: Record<keyof EmailPreferences, string> = {
  contracts: "Contracts",
  invoices: "Invoices",
  approvals: "Approvals",
  changeRequests: "Change requests",
  updates: "Project updates",
  mentions: "Mentions",
  digest: "Weekly digest",
};

export default function PersonDetail({ loaderData }: Route.ComponentProps) {
  const { person, organizations } = loaderData;
  const organization =
    typeof person.organization === "object"
      ? person.organization
      : organizations.find((o) => o._id === person.organization);
  const prefs = person.emailPreferences;

  return (
    <div className="max-w-5xl">
      <AdminPageHeader
        title={`${person.firstName} ${person.lastName}`}
        description={person.email}
        backTo="/cpadmin/people"
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={person.isActive ? "default" : "secondary"}>
              {person.isActive ? "Active" : person.hasActivated ? "Inactive" : "Invited"}
            </Badge>
          </div>
        }
      />

      {loaderData.employment && (
        <EmploymentPanel
          key={loaderData.employment.profile?.revision ?? 0}
          profile={loaderData.employment.profile}
          person={person}
          canGrant={loaderData.canGrant}
          today={loaderData.today}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Profile</CardTitle>
              <CardDescription>Who this person is in the portal.</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="text-foreground">{person.email}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Role</dt>
                  <dd className="text-foreground">
                    {ROLE_LABEL[person.role]}
                    {person.role === "user" && person.orgRole && (
                      <span className="text-muted-foreground"> · {ORG_ROLE_LABEL[person.orgRole]}</span>
                    )}
                  </dd>
                </div>
                {person.title && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Title</dt>
                    <dd className="text-foreground">{person.title}</dd>
                  </div>
                )}
                {person.phone && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Phone</dt>
                    <dd className="text-foreground">{person.phone}</dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Email preferences</CardTitle>
              <CardDescription>
                Transactional email opt-outs, managed from portal settings or the unsubscribe link.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1">
              {prefs ? (
                (Object.keys(EMAIL_PREF_LABEL) as (keyof EmailPreferences)[]).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-muted transition-colors"
                  >
                    <p className="text-sm text-foreground">{EMAIL_PREF_LABEL[key]}</p>
                    <Badge variant={prefs[key] ? "default" : "secondary"}>
                      {prefs[key] ? "On" : "Off"}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Defaulting to all emails on.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Organization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {organization ? (
                <>
                  <Link
                    to={`/cpadmin/organizations/${organization._id}`}
                    className="block text-foreground font-medium hover:text-primary-bright transition-colors"
                  >
                    {organization.name}
                  </Link>
                  <p className="text-muted-foreground">{organization.billingEmail}</p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  {person.role === "user"
                    ? "No organization assigned."
                    : "Staff account — no client organization."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="mt-6">
        <Link
          to="/cpadmin/people"
          className="text-xs text-muted-foreground hover:text-ink-secondary transition-colors"
        >
          ← Back to people
        </Link>
      </p>
    </div>
  );
}
