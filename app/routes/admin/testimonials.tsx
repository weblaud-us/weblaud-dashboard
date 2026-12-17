import { useEffect, useState } from "react";
import { Link, useFetcher } from "react-router";
import type { Route } from "./+types/testimonials";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { AdminPagination } from "~/components/admin/pagination";
import type { Paginated, Testimonial } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Checkbox } from "~/components/ui/checkbox";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { Quote, Plus, Eye } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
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

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const { page, limit } = readPageParams(url);
  const result = await callAdminApi(request, (accessToken) =>
    apiFetch<Paginated<Testimonial>>(
      `/testimonials/admin?page=${page}&limit=${limit}`,
      { accessToken },
    ),
  );
  redirectPastLastPage(url, result.meta);
  return { result };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));

  try {
    if (intent === "delete") {
      const id = String(formData.get("id"));
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/testimonials/${id}`, { method: "DELETE", accessToken }),
      );
      return { ok: true };
    }

    const body = {
      quote: String(formData.get("quote") ?? ""),
      authorName: String(formData.get("authorName") ?? ""),
      authorTitle: String(formData.get("authorTitle") ?? ""),
      isActive: formData.get("isActive") === "on",
    };

    if (intent === "create") {
      await callAdminApi(request, (accessToken) =>
        apiFetch("/testimonials", { method: "POST", accessToken, body }),
      );
    } else {
      const id = String(formData.get("id"));
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/testimonials/${id}`, {
          method: "PATCH",
          accessToken,
          body,
        }),
      );
    }
    return { ok: true };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
}

export default function AdminTestimonials({
  loaderData,
}: Route.ComponentProps) {
  const { result } = loaderData;
  const fetcher = useFetcher<typeof action>();
  const [editing, setEditing] = useState<Testimonial | "new" | null>(null);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      setEditing(null);
    }
  }, [fetcher.state, fetcher.data]);

  const isSaving = fetcher.state !== "idle";
  const editingItem = editing !== "new" ? editing : null;
  const [query, setQuery] = useState("");
  const filtered = result.items.filter((t) =>
    t.authorName.toLowerCase().includes(query.toLowerCase()) ||
    t.quote.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="Testimonials"
        description="Quotes shown on the home page."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Add Testimonial
          </Button>
        }
      />

      {result.items.length > 0 && (
        <ListSearch value={query} onChange={setQuery} placeholder="Search this page..." className="mb-4" />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState
            icon={Quote}
            title="No testimonials yet"
            description="Add your first quote to show it on the home page."
            action={
              <Button size="sm" onClick={() => setEditing("new")}>
                <Plus className="size-4" />
                Add Testimonial
              </Button>
            }
          />
        ) : (
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-ink-secondary">Quote</TableHead>
              <TableHead className="text-ink-secondary">Author</TableHead>
              <TableHead className="text-ink-secondary">Status</TableHead>
              <TableHead className="text-ink-secondary text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow className="border-border">
                <TableCell colSpan={4} className="text-muted-foreground py-8 text-center">
                  No testimonials match "{query}".
                </TableCell>
              </TableRow>
            )}
            {filtered.map((testimonial) => (
              <TableRow key={testimonial._id} className="border-border">
                <TableCell mobileLabel="Quote" className="max-w-md">
                  <Link
                    to={`/cpadmin/testimonials/${testimonial._id}`}
                    className="block truncate text-foreground font-medium hover:text-primary-bright transition-colors"
                  >
                    {testimonial.quote}
                  </Link>
                </TableCell>
                <TableCell mobileLabel="Author" className="text-muted-foreground">
                  {testimonial.authorName}
                  <span className="text-muted-foreground">
                    {" "}
                    — {testimonial.authorTitle}
                  </span>
                </TableCell>
                <TableCell mobileLabel="Status">
                  <Badge
                    variant={testimonial.isActive ? "default" : "secondary"}
                  >
                    {testimonial.isActive ? "Active" : "Hidden"}
                  </Badge>
                </TableCell>
                <TableCell mobileLabel="Actions" className="text-right space-x-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/cpadmin/testimonials/${testimonial._id}`}>
                      <Eye className="size-3.5" />
                      View
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(testimonial)}
                  >
                    Edit
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" size="sm">
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>
                          Delete testimonial?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          This permanently removes this quote from{" "}
                          {testimonial.authorName}.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() =>
                            fetcher.submit(
                              { intent: "delete", id: testimonial._id },
                              { method: "post" },
                            )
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

      <AdminPagination meta={result.meta} noun="testimonials" />

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Testimonial" : "Add Testimonial"}
            </DialogTitle>
          </DialogHeader>

          <fetcher.Form method="post" className="space-y-4">
            <input
              type="hidden"
              name="intent"
              value={editingItem ? "update" : "create"}
            />
            {editingItem && (
              <input type="hidden" name="id" value={editingItem._id} />
            )}

            <div className="space-y-2">
              <Label htmlFor="quote">Quote</Label>
              <Textarea
                id="quote"
                name="quote"
                required
                className="h-24"
                defaultValue={editingItem?.quote}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="authorName">Author name</Label>
                <Input
                  id="authorName"
                  name="authorName"
                  required
                  defaultValue={editingItem?.authorName}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="authorTitle">Author title</Label>
                <Input
                  id="authorTitle"
                  name="authorTitle"
                  required
                  defaultValue={editingItem?.authorTitle}
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-ink-secondary">
              <Checkbox
                name="isActive"
                defaultChecked={editingItem?.isActive ?? true}
              />
              Visible on the site
            </label>

            {fetcher.data && "error" in fetcher.data && fetcher.data.error && (
              <p role="alert" className="text-danger-ink text-sm">{fetcher.data.error}</p>
            )}

            <DialogFooter>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </fetcher.Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
