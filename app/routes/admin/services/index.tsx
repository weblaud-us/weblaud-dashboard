import { useState } from "react";
import { Link, useSubmit, useNavigation } from "react-router";
import type { Route } from "./+types/index";
import { apiFetch, ApiError, resolveMediaUrl } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { AdminService } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { Eye, Wrench, Plus } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";

export async function loader() {
  const services = await apiFetch<AdminService[]>("/services");
  return {
    services: services.map((service) => ({
      ...service,
      image: service.image ? resolveMediaUrl(service.image) : service.image,
    })),
  };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const id = String(formData.get("id"));
  try {
    await callAdminApi(request, (accessToken) =>
      apiFetch(`/services/${id}`, { method: "DELETE", accessToken }),
    );
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
  return null;
}

export default function AdminServicesIndex({
  loaderData,
}: Route.ComponentProps) {
  const { services } = loaderData;
  const submit = useSubmit();
  const navigation = useNavigation();
  const deletingId = navigation.formData?.get("id")
    ? String(navigation.formData.get("id"))
    : null;
  const [query, setQuery] = useState("");
  const filtered = services.filter((s) =>
    s.title.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="Services"
        description="Service cards shown on /services."
        actions={
          <Button asChild>
            <Link to="/cpadmin/services/new">
              <Plus className="size-4" />
              New Service
            </Link>
          </Button>
        }
      />

      {services.length > 0 && (
        <ListSearch value={query} onChange={setQuery} placeholder="Search services..." className="mb-4" />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {services.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title="No services yet"
            description="Add your first service to show it on the site."
            action={
              <Button asChild size="sm">
                <Link to="/cpadmin/services/new">
                  <Plus className="size-4" />
                  New Service
                </Link>
              </Button>
            }
          />
        ) : (
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-ink-secondary">Image</TableHead>
              <TableHead className="text-ink-secondary">Title</TableHead>
              <TableHead className="text-ink-secondary">Features</TableHead>
              <TableHead className="text-ink-secondary text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow className="border-border">
                <TableCell colSpan={4} className="text-muted-foreground py-8 text-center">
                  No services match "{query}".
                </TableCell>
              </TableRow>
            )}
            {filtered.map((service) => (
              <TableRow key={service._id} className="border-border">
                <TableCell mobileLabel="Image">
                  {service.image ? (
                    <img
                      src={service.image}
                      alt={service.title}
                      className="size-12 rounded-md object-cover"
                    />
                  ) : (
                    <div className="size-12 rounded-md bg-muted" />
                  )}
                </TableCell>
                <TableCell mobileLabel="Title">
                  <Link
                    to={`/cpadmin/services/${service._id}`}
                    className="text-foreground font-medium hover:text-primary-bright transition-colors"
                  >
                    {service.title}
                  </Link>
                </TableCell>
                <TableCell mobileLabel="Features" detail className="text-muted-foreground">
                  {service.features.length}
                </TableCell>
                <TableCell mobileLabel="Actions" className="text-right space-x-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/cpadmin/services/${service._id}`}>
                      <Eye className="size-3.5" />
                      View
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/cpadmin/services/${service._id}/edit`}>
                      Edit
                    </Link>
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={deletingId === service._id}
                      >
                        {deletingId === service._id ? "Deleting..." : "Delete"}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete service?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This permanently deletes "{service.title}". This
                          can't be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() =>
                            submit({ id: service._id }, { method: "post" })
                          }
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        )}
      </div>
    </div>
  );
}
