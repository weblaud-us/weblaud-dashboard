import { useSearchParams } from "react-router";
import { Form, redirect, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/new";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { Organization, PortalUser, ProjectStaffRef } from "~/lib/types";
import { AdminPageHeader } from "~/components/admin/page-header";
import { ClientProjectForm, parseClientProjectForm } from "./project-form";

interface UsersListResponse {
  items: PortalUser[];
  total: number;
  page: number;
  limit: number;
}

/** Staff eligible to be a PM/team member: admins and managers, not clients or content editors. */
function toStaffList(users: PortalUser[]): ProjectStaffRef[] {
  return users
    .filter((u) => u.role === "admin" || u.role === "manager")
    .map((u) => ({
      _id: u._id,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      avatar: u.avatar,
      title: u.title,
      role: u.role,
    }));
}

export async function loader({ request }: Route.LoaderArgs) {
  const [organizations, users] = await Promise.all([
    callAdminApi(request, (accessToken) =>
      apiFetch<Organization[]>("/organizations", { accessToken }),
    ),
    callAdminApi(request, (accessToken) =>
      apiFetch<UsersListResponse>("/users?page=1&limit=200", { accessToken }),
    ),
  ]);
  return { organizations, staff: toStaffList(users.items) };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const body = parseClientProjectForm(formData);

  try {
    const key = String(formData.get("conversion") ?? "");
    if (key && !/^(contact|estimates|audits)-[a-f0-9]{24}$/.test(key))
      return { error: "Invalid conversion." };
    const project = await callAdminApi(request, (accessToken) =>
      apiFetch<{ _id: string }>(
        key ? `/onboarding/conversions/${key}/project` : "/client-projects",
        { method: "POST", accessToken, body },
      ),
    );
    throw redirect(`/cpadmin/client-projects/${project._id}/onboarding`);
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong. Please try again." };
  }
}

export default function NewClientProject({ loaderData }: Route.ComponentProps) {
  const { organizations, staff } = loaderData;
  const [params] = useSearchParams();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div className="max-w-5xl">
      <AdminPageHeader
        title="New Client Project"
        description="Set up a project the client will see in their portal."
        backTo="/cpadmin/client-projects"
      />

      <Form method="post">
        {params.get("conversion") && (
          <>
            <input type="hidden" name="conversion" value={params.get("conversion")!} />
            <p className="text-sm rounded-lg bg-accent p-4 mb-5">
              Client linked. Set up the project now or return from Today.
            </p>
          </>
        )}
        <ClientProjectForm
          initialOrganization={params.get("organization") ?? undefined}
          organizations={organizations}
          staff={staff}
          submitLabel="Create Project"
          isSubmitting={isSubmitting}
          error={actionData?.error}
        />
      </Form>
    </div>
  );
}
