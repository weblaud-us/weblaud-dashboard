import { useState } from "react";
import {
  Form,
  Link,
  useLoaderData,
  useRevalidator,
  useSearchParams,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";
import { RefreshCw, SlidersHorizontal } from "lucide-react";
import { baseFor, read, send, field, segment } from "~/lib/work.server";
import { AdminPageHeader } from "~/components/admin/page-header";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import { Button } from "~/components/ui/button";
import { TodayRows, groups, type TodayPage } from "~/components/dashboard/today";

export const headers = () => ({ "Cache-Control": "private, no-store" });

export async function loader({ request }: LoaderFunctionArgs) {
  const base = baseFor(request);
  const search = new URL(request.url).searchParams;
  const params = new URLSearchParams({ area: base.slice(1) });
  for (const k of ["when", "owner", "project", "category", "q", "page", "limit"])
    if (search.get(k)) params.set(k, search.get(k)!);
  try {
    const page = await read<TodayPage>(request, "/work/today?" + params);
    return { page: page?.items ? page : null, base };
  } catch (e) {
    if (e instanceof Response) throw e;
    return { page: null, base };
  }
}

export async function action({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  if (field(form, "intent") !== "mark-read") throw new Response("Invalid action", { status: 400 });
  return send(request, "PATCH", "/portal/notifications/" + segment(field(form, "id")) + "/read");
}

export default function Today() {
  const { page, base } = useLoaderData<typeof loader>();
  const [params] = useSearchParams();
  const revalidator = useRevalidator();
  const when = params.get("when") || "";
  const [showFilters, setShowFilters] = useState(false);
  const active = ["q", "project", "owner", "category"].filter((k) => params.get(k)).length;
  function url(bucket: string, n = 1) {
    const next = new URLSearchParams(params);
    if (bucket) next.set("when", bucket);
    else next.delete("when");
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    return base + "/today?" + next;
  }
  return (
    <div className="mx-auto max-w-5xl">
      <AdminPageHeader
        title="Today"
        description={
          page
            ? new Intl.DateTimeFormat("en-GB", {
                weekday: "long",
                month: "long",
                day: "numeric",
                timeZone: "UTC",
              }).format(new Date(page.today)) + " · Bangladesh time"
            : "Your open actions"
        }
        actions={
          <Button
            variant="outline"
            className="hidden sm:inline-flex"
            onClick={() => revalidator.revalidate()}
            disabled={revalidator.state !== "idle"}
          >
            <RefreshCw />
            Refresh
          </Button>
        }
      />
      {!page ? (
        <div role="alert" className="border bg-card rounded-xl p-5">
          Couldn’t load your actions.{" "}
          <Button onClick={() => revalidator.revalidate()} variant="outline">
            Retry
          </Button>
        </div>
      ) : (
        <>
          <nav aria-label="Priorities" className="mb-5 flex flex-wrap gap-2">
            {Object.entries({ "": "All", ...groups }).map(([key, label]) => (
              <Link
                key={key}
                to={url(key)}
                aria-current={key === when ? "page" : undefined}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium border ${key === when ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-accent"}`}
              >
                {label}
                <span className="tabular-nums">
                  {key ? page.counts[key as keyof typeof groups] : page.all}
                </span>
              </Link>
            ))}
          </nav>
          <section className="rounded-xl border bg-card shadow-surface overflow-hidden">
            <div className="lg:hidden flex items-center justify-between border-b px-4 py-2">
              <div className="flex gap-1">
                <Button
                  type="button"
                  aria-label="Refresh"
                  className="sm:hidden"
                  variant="ghost"
                  size="icon"
                  onClick={() => revalidator.revalidate()}
                  disabled={revalidator.state !== "idle"}
                >
                  <RefreshCw />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowFilters((v) => !v)}
                  aria-controls="action-filters"
                  aria-expanded={showFilters}
                >
                  <SlidersHorizontal />
                  Filters{active ? ` (${active})` : ""}
                </Button>
              </div>
              {active ? (
                <Link className="text-sm text-primary" to={base + "/today"}>
                  Clear filters
                </Link>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {page.total} {page.total === 1 ? "action" : "actions"}
                </span>
              )}
            </div>
            <Form
              id="action-filters"
              method="get"
              onSubmit={() => setShowFilters(false)}
              key={params.toString()}
              className={`${showFilters ? "flex" : "hidden"} flex-col lg:flex lg:flex-row lg:items-center gap-2 border-b p-4`}
            >
              {when && <input type="hidden" name="when" value={when} />}
              <Input
                name="q"
                type="search"
                maxLength={150}
                placeholder="Search actions"
                aria-label="Search actions"
                defaultValue={params.get("q") ?? ""}
                className="min-w-0 lg:flex-1"
              />
              {(
                [
                  ["category", "Categories", page.options.categories],
                  ["owner", "Owners", page.options.owners],
                  ["project", "Projects", page.options.projects],
                ] as const
              ).map(([name, title, options]) =>
                options.length > 0 || params.get(name) ? (
                  <Select
                    key={name}
                    name={name}
                    aria-label={title}
                    className="min-w-0 w-full lg:w-36"
                    defaultValue={params.get(name) ?? ""}
                  >
                    <option value="">{title}</option>
                    {options.map((o) =>
                      typeof o === "string" ? (
                        <option key={o}>{o}</option>
                      ) : (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ),
                    )}
                  </Select>
                ) : null,
              )}
              <Button type="submit">Apply</Button>
              <Button variant="ghost" asChild>
                <Link to={base + "/today"}>Reset</Link>
              </Button>
            </Form>
            <TodayRows page={page} />
            {page.pages > 1 && (
              <nav
                className="border-t flex gap-3 flex-wrap justify-between items-center p-4 text-sm"
                aria-label="Pages"
              >
                {page.page > 1 && (
                  <Button asChild variant="outline">
                    <Link to={url(when, page.page - 1)}>Previous</Link>
                  </Button>
                )}
                <span>
                  Page {page.page} of {page.pages} · {page.total} actions
                </span>
                {page.page < page.pages && (
                  <Button asChild variant="outline">
                    <Link to={url(when, page.page + 1)}>Next</Link>
                  </Button>
                )}
              </nav>
            )}
          </section>
        </>
      )}
    </div>
  );
}
