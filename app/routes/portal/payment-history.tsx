import { DownloadLink } from "~/components/portal/download-link";
import { Link } from "react-router";
import type { Route } from "./+types/payment-history";
import { read, segment } from "~/lib/work.server";
import { requirePortalUser } from "~/lib/portal.server";
import { LocalTime } from "~/components/ui/local-time";
import { Panel } from "~/components/portal/operation-form";
type History = {
  number: string;
  currency: string;
  total: number;
  paid: number;
  remaining: number;
  status: string;
  payments: {
    _id: string;
    provider: string;
    settledAt?: string;
    createdAt: string;
    amount: number;
  }[];
};
export async function loader({ request, params }: Route.LoaderArgs) {
  await requirePortalUser(request);
  return read<History>(request, "/portal/invoices/" + segment(params.id) + "/history");
}
export default function PaymentHistory({ loaderData: d, params }: Route.ComponentProps) {
  const money = (value: number) =>
    d.currency +
    " " +
    value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  return (
    <div className="grid gap-5">
      <Link className="text-sm text-primary" to={"/portal/billing#record-" + params.id}>
        Back to billing
      </Link>
      <h1 className="text-2xl font-semibold">Invoice {d.number}</h1>
      <div className="grid gap-3 @[620px]:grid-cols-3">
        {[
          ["Invoice total", d.total],
          ["Confirmed payments", d.paid],
          ["Remaining", d.remaining],
        ].map(([k, n]) => (
          <Panel key={k} title={String(k)}>
            <strong className="text-xl">{money(Number(n))}</strong>
          </Panel>
        ))}
      </div>
      <Panel title="Confirmed payments">
        {!d.payments.length && (
          <p className="text-sm text-muted-foreground">
            No confirmed payment records are available.
          </p>
        )}
        {d.payments.map((p) => {
          const date = p.settledAt || p.createdAt;
          return (
            <div
              key={p._id}
              className="flex flex-wrap justify-between items-center gap-3 border-t pt-3 text-sm"
            >
              <div>
                <strong>{money(p.amount)}</strong>
                <p>
                  <LocalTime value={date} withTime /> · {p.provider}
                </p>
              </div>
              <DownloadLink
                className="text-primary underline inline-flex min-h-11 items-center"
                filename={`WebLaud-Receipt-${p._id}.pdf`}
                href={`/portal/invoices/${params.id}/payments/${p._id}/receipt`}
              >
                Download receipt PDF
              </DownloadLink>
            </div>
          );
        })}
        <a href={`/portal/invoices/${params.id}/pdf`} className="text-sm text-primary underline">
          Download invoice PDF
        </a>
      </Panel>
    </div>
  );
}
