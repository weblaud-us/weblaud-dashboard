import { Link, useFetcher } from "react-router";
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import type { Route } from "./+types/settings";
import { answer, readFinance, refused, writeFinance } from "~/lib/finance.server";
import { readNumber, type FinanceSettings } from "~/lib/finance";
import { useFinance } from "~/components/finance/shared";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Button } from "~/components/ui/button";

export async function loader({ request }: Route.LoaderArgs) {
  return readFinance<FinanceSettings>(request, "/settings");
}

export async function action({ request }: Route.ActionArgs) {
  const data = await request.formData();
  const defaultRate = readNumber(data.get("defaultRate"));
  if (!(defaultRate > 0)) return answer(refused("Enter the BDT value of one US dollar."));
  const addCategory = String(data.get("addCategory") ?? "").trim();
  return answer(
    writeFinance(request, "PATCH", "/settings", { defaultRate, ...(addCategory ? { addCategory } : {}) }),
  );
}

export default function Settings({ loaderData }: Route.ComponentProps) {
  const { base, canEdit } = useFinance();
  const save = useFetcher<typeof action>();
  const category = useRef<HTMLInputElement>(null);
  const { people, categories, defaultRate } = loaderData;
  useEffect(() => {
    if (save.data?.ok && category.current) category.current.value = "";
  }, [save.data]);
  return (
    <div className="grid gap-5 lg:grid-cols-[3fr_2fr] items-start">
      <save.Form method="post" className="rounded-xl border bg-card p-5 shadow-surface sm:p-6 space-y-6">
        <section>
          <h2 className="text-base font-semibold">Exchange rate</h2>
          <p className="my-2 text-sm text-muted-foreground">
            New entries start at this rate. Saved entries keep their original rate.
          </p>
          <Label htmlFor="defaultRate">BDT per USD</Label>
          <Input
            className="mt-2 max-w-56"
            id="defaultRate"
            name="defaultRate"
            type="number"
            min="1"
            step="0.0001"
            max="10000"
            required
            defaultValue={defaultRate ?? ""}
            readOnly={!canEdit}
          />
        </section>
        <section className="border-t pt-5">
          <h2 className="text-base font-semibold">Expense categories</h2>
          <ul className="flex flex-wrap gap-2 my-4">
            {categories.map((name) => (
              <li key={name}>
                <Link
                  className="inline-block rounded-md bg-muted hover:underline text-sm py-1 px-2"
                  to={base + "/transactions?category=" + encodeURIComponent(name)}
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
          {canEdit && (
            <>
              <Label htmlFor="addCategory">Add a category</Label>
              <Input
                ref={category}
                className="mt-2"
                id="addCategory"
                name="addCategory"
                maxLength={60}
                placeholder="Category name"
              />
            </>
          )}
        </section>
        {canEdit && (
          <div className="flex gap-3 items-center flex-wrap">
            <Button type="submit" disabled={save.state !== "idle"}>
              {save.state === "idle" ? "Save settings" : "Saving…"}
            </Button>
            {save.state === "idle" &&
              save.data &&
              (save.data.ok ? (
                <p role="status" className="text-sm">
                  Settings saved
                </p>
              ) : (
                <p role="alert" className="text-sm text-danger-ink">
                  {save.data.error}
                </p>
              ))}
          </div>
        )}
      </save.Form>
      <section className="rounded-xl border bg-card p-5 shadow-surface sm:p-6">
        <h2 className="font-semibold">Financial participants</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {people.filter((p) => p.active).length} active · {people.filter((p) => !p.active).length} inactive
        </p>
        <p className="mt-3 text-sm">
          Manage partners, former partners and workers in People &amp; balances. A ledger record does not
          grant dashboard access.
        </p>
        <Link
          className="mt-3 inline-flex items-center gap-1 min-h-11 text-primary-bright text-sm hover:underline"
          to={base + "/balances"}
        >
          People &amp; balances <ArrowUpRight aria-hidden size={16} />
        </Link>
      </section>
    </div>
  );
}
