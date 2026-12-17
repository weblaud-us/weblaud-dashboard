import { useState } from "react";
import { useFetcher } from "react-router";
import { Building2, ExternalLink, Plus } from "lucide-react";
import type { Route } from "./+types/client-showcase";
import {
  ClientShowcaseEditor,
  type ShowcaseClient,
} from "~/components/admin/client-showcase-editor";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { apiFetch, ApiError } from "~/lib/api.server";
import { readShowcaseForm, ShowcaseFormError } from "~/lib/showcase-form";
import { callAdminApi } from "~/lib/session.server";

const ADMIN_API = "/client-showcase/admin";

interface ShowcaseList {
  clients: ShowcaseClient[];
  launchDraftsAvailable: boolean;
}

export function loader({ request }: Route.LoaderArgs) {
  return callAdminApi(request, (accessToken) =>
    apiFetch<ShowcaseList>(ADMIN_API, { accessToken }),
  );
}

function uploadShowcaseImage(request: Request) {
  return async (file: File) => {
    const body = new FormData();
    body.set("image", file, file.name);
    const { url } = await callAdminApi(request, (accessToken) =>
      apiFetch<{ url: string }>(`${ADMIN_API}/images`, {
        method: "POST",
        accessToken,
        body,
      }),
    );
    return url;
  };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = form.get("intent");
  const readClient = () => readShowcaseForm(form, uploadShowcaseImage(request));

  try {
    if (intent === "launch-drafts") {
      const { added } = await callAdminApi(request, (accessToken) =>
        apiFetch<{ added: number }>(`${ADMIN_API}/launch-drafts`, {
          method: "POST",
          accessToken,
        }),
      );
      return {
        ok: true,
        message: added > 0 ? "Launch drafts added." : "Launch drafts already exist.",
      };
    }

    if (intent === "create") {
      const body = await readClient();
      await callAdminApi(request, (accessToken) =>
        apiFetch(ADMIN_API, {
          method: "POST",
          accessToken,
          body,
        }),
      );
      return { ok: true };
    }

    if (intent === "update" && typeof form.get("id") === "string") {
      const id = encodeURIComponent(String(form.get("id")));
      const body = await readClient();
      await callAdminApi(request, (accessToken) =>
        apiFetch(`${ADMIN_API}/${id}`, {
          method: "PUT",
          accessToken,
          body: { ...body, published: form.get("status") === "published" },
        }),
      );
      return { ok: true };
    }

    return { error: "Invalid showcase action." };
  } catch (error) {
    if (error instanceof Response) throw error;
    if (error instanceof ShowcaseFormError) return { error: error.message };
    if (error instanceof ApiError) return { error: error.message };
    return { error: "Could not save the client showcase. Try again." };
  }
}

export default function ClientShowcaseAdmin({ loaderData }: Route.ComponentProps) {
  const { clients, launchDraftsAvailable } = loaderData;
  const launch = useFetcher<typeof action>();
  const [editing, setEditing] = useState<ShowcaseClient | "new" | null>(null);

  return (
    <div>
      <AdminPageHeader
        title="Client Showcase"
        description="Manage the clients and projects anyone with the showcase link can view."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Add client
        </Button>
        <Button variant="outline" asChild>
          <a href="/clients" target="_blank" rel="noopener" aria-label="Open showcase in a new tab">
            <ExternalLink className="size-4" />
            Open showcase
          </a>
        </Button>
        {launchDraftsAvailable && (
          <launch.Form method="post">
            <Button
              type="submit"
              name="intent"
              value="launch-drafts"
              variant="outline"
              disabled={launch.state !== "idle"}
            >
              {launch.state === "idle" ? "Add launch drafts" : "Adding drafts…"}
            </Button>
          </launch.Form>
        )}
      </div>

      {launch.data?.error && <p role="alert" className="mb-4 text-sm text-danger-ink">{launch.data.error}</p>}
      {launch.data?.message && <p role="status" className="mb-4 text-sm text-ink-secondary">{launch.data.message}</p>}

      {clients.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No clients yet"
          description="Add a client or load the two launch drafts."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Client</TableHead>
                <TableHead>Projects</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((client) => (
                <TableRow key={client._id}>
                  <TableCell mobileLabel="Client" className="max-w-xs whitespace-normal">
                    <div className="flex items-center gap-3">
                      {client.logo ? (
                        <img
                          src={client.logo}
                          alt=""
                          width={36}
                          height={36}
                          className="size-9 shrink-0 rounded-md bg-[#ffffff] object-contain p-1"
                        />
                      ) : (
                        <span
                          aria-hidden
                          className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-xs font-semibold text-ink-secondary"
                        >
                          {client.name.trim().charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="font-medium [overflow-wrap:anywhere]">{client.name}</span>
                    </div>
                  </TableCell>
                  <TableCell mobileLabel="Projects" detail className="max-w-sm whitespace-normal text-sm text-ink-secondary [overflow-wrap:anywhere]">
                    {client.projects.map(({ name }) => name).filter(Boolean).join(", ") || "None yet"}
                  </TableCell>
                  <TableCell mobileLabel="Status">
                    <Badge variant={client.published ? "default" : "outline"}>
                      {client.published ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell mobileLabel="Actions" className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(client)}
                      aria-label={`Edit ${client.name}`}
                    >
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <ClientShowcaseEditor
          client={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
