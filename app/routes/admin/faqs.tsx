import { useEffect, useState } from "react";
import { Link, useFetcher } from "react-router";
import type { Route } from "./+types/faqs";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import { readPageParams, redirectPastLastPage } from "~/lib/pagination";
import { AdminPagination } from "~/components/admin/pagination";
import type { Paginated, Faq } from "~/lib/types";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { Label } from "~/components/ui/label";
import { Checkbox } from "~/components/ui/checkbox";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { Eye, HelpCircle, Plus } from "lucide-react";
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
    apiFetch<Paginated<Faq>>(`/faqs/admin?page=${page}&limit=${limit}`, {
      accessToken,
    }),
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
        apiFetch(`/faqs/${id}`, { method: "DELETE", accessToken }),
      );
      return { ok: true };
    }

    const body = {
      question: String(formData.get("question") ?? ""),
      answer: String(formData.get("answer") ?? ""),
      order: Number(formData.get("order") ?? 0),
      isActive: formData.get("isActive") === "on",
    };

    if (intent === "create") {
      await callAdminApi(request, (accessToken) =>
        apiFetch("/faqs", { method: "POST", accessToken, body }),
      );
    } else {
      const id = String(formData.get("id"));
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/faqs/${id}`, {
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

export default function AdminFaqs({ loaderData }: Route.ComponentProps) {
  const { result } = loaderData;
  const fetcher = useFetcher<typeof action>();
  const [editing, setEditing] = useState<Faq | "new" | null>(null);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) {
      setEditing(null);
    }
  }, [fetcher.state, fetcher.data]);

  const isSaving = fetcher.state !== "idle";
  const editingItem = editing !== "new" ? editing : null;
  const [query, setQuery] = useState("");
  const filtered = result.items.filter((f) =>
    f.question.toLowerCase().includes(query.toLowerCase()) ||
    f.answer.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div>
      <AdminPageHeader
        title="FAQ"
        description="Questions and answers shown on the home page."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Add Question
          </Button>
        }
      />

      {result.items.length > 0 && (
        <ListSearch value={query} onChange={setQuery} placeholder="Search this page..." className="mb-4" />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {result.items.length === 0 ? (
          <EmptyState
            icon={HelpCircle}
            title="No FAQ items yet"
            description="Add your first question to show it on the home page."
            action={
              <Button size="sm" onClick={() => setEditing("new")}>
                <Plus className="size-4" />
                Add Question
              </Button>
            }
          />
        ) : (
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-ink-secondary">Question</TableHead>
              <TableHead className="text-ink-secondary">Order</TableHead>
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
                  No FAQ items match "{query}".
                </TableCell>
              </TableRow>
            )}
            {filtered.map((faq) => (
              <TableRow key={faq._id} className="border-border">
                <TableCell mobileLabel="Question" className="max-w-md truncate">
                  <Link
                    to={`/cpadmin/faqs/${faq._id}`}
                    className="text-foreground font-medium hover:text-primary-bright transition-colors"
                  >
                    {faq.question}
                  </Link>
                </TableCell>
                <TableCell mobileLabel="Order" detail className="text-muted-foreground">{faq.order}</TableCell>
                <TableCell mobileLabel="Status">
                  <Badge variant={faq.isActive ? "default" : "secondary"}>
                    {faq.isActive ? "Active" : "Hidden"}
                  </Badge>
                </TableCell>
                <TableCell mobileLabel="Actions" className="text-right space-x-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/cpadmin/faqs/${faq._id}`}>
                      <Eye className="size-3.5" />
                      View
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing(faq)}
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
                        <AlertDialogTitle>Delete question?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This permanently removes "{faq.question}" from the
                          FAQ section.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() =>
                            fetcher.submit(
                              { intent: "delete", id: faq._id },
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

      <AdminPagination meta={result.meta} noun="FAQs" />

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Question" : "Add Question"}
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
              <Label htmlFor="question">Question</Label>
              <Textarea
                id="question"
                name="question"
                required
                className="h-16"
                defaultValue={editingItem?.question}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="answer">Answer</Label>
              <Textarea
                id="answer"
                name="answer"
                required
                className="h-24"
                defaultValue={editingItem?.answer}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="order">Display order</Label>
              <Input
                id="order"
                name="order"
                type="number"
                defaultValue={editingItem?.order ?? 0}
              />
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
