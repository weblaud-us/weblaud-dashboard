import { useState } from "react";
import { Link, useFetcher } from "react-router";
import type { Route } from "./+types/index";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { Contract, ContractType, Organization } from "~/lib/types";
import { DOCUMENT_TYPE_PLURAL } from "~/lib/types";
import { ADMIN_STATUS_LABEL, STATUS_VARIANT, documentTypeLabel } from "~/lib/documents";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { ListSearch } from "~/components/admin/list-search";
import { FileSignature, Plus, Ban, Pencil, Eye, PenLine } from "lucide-react";
import { cn } from "~/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

export async function loader({ request }: Route.LoaderArgs) {
  const contracts = await callAdminApi(request, (accessToken) =>
    apiFetch<Contract[]>("/contracts", { accessToken }),
  );
  return { contracts };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = String(formData.get("intent"));
  const id = String(formData.get("id"));

  try {
    if (intent === "void") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/contracts/${id}/void`, { method: "POST", accessToken }),
      );
    } else if (intent === "delete") {
      await callAdminApi(request, (accessToken) =>
        apiFetch(`/contracts/${id}`, { method: "DELETE", accessToken }),
      );
    }
    return { ok: true };
  } catch (err) {
    if (err instanceof Response) throw err;
    if (err instanceof ApiError) return { error: err.message };
    return { error: "Something went wrong." };
  }
}

function RowActions({ contract }: { contract: Contract }) {
  const fetcher = useFetcher();
  const isBusy = fetcher.state !== "idle";
  const terminal = contract.status === "accepted" || contract.status === "void";

  return (
    <div className="flex items-center justify-end gap-2">
      <Link to={`/cpadmin/contracts/${contract._id}`}>
        <Button type="button" size="sm" variant="ghost">
          <Eye className="size-3.5" />
          View
        </Button>
      </Link>
      {/*
        Sending now asks how (portal or secure link) and to whom, so it lives
        on the detail page rather than as a one-click row action.
      */}
      {contract.status === "client_signed" && (
        <Link to={`/cpadmin/contracts/${contract._id}`}>
          <Button type="button" size="sm" variant="outline">
            <PenLine className="size-3.5" />
            Countersign
          </Button>
        </Link>
      )}
      {contract.status === "draft" && (
        <Link to={`/cpadmin/contracts/${contract._id}/edit`}>
          <Button type="button" size="sm" variant="ghost">
            <Pencil className="size-3.5" />
            Edit
          </Button>
        </Link>
      )}
      {!terminal && (
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="void" />
          <input type="hidden" name="id" value={contract._id} />
          <Button type="submit" size="sm" variant="destructive" disabled={isBusy}>
            <Ban className="size-3.5" />
            Void
          </Button>
        </fetcher.Form>
      )}
    </div>
  );
}

export default function AdminContractsIndex({ loaderData }: Route.ComponentProps) {
  const { contracts } = loaderData;
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ContractType | null>(null);

  const needsCountersign = contracts.filter((c) => c.status === "client_signed").length;
  const presentTypes = Array.from(new Set(contracts.map((c) => c.type ?? "contract")));

  const filtered = contracts.filter((c) => {
    if (type && (c.type ?? "contract") !== type) return false;
    const q = query.toLowerCase();
    if (!q) return true;
    const org = c.organization as Organization | undefined;
    return (
      c.title.toLowerCase().includes(q) ||
      (typeof org === "object" && org?.name?.toLowerCase().includes(q)) ||
      (c.recipient?.email?.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div>
      <AdminPageHeader
        title="Documents"
        description="Contracts, quotations, NDAs and proposals clients review and sign."
        actions={
          <Link to="/cpadmin/contracts/new">
            <Button>
              <Plus className="size-4" />
              New document
            </Button>
          </Link>
        }
      />

      {needsCountersign > 0 && (
        <div className="mb-4 rounded-lg border border-[#0A84FF]/25 bg-[#0A84FF]/[0.07] px-4 py-3">
          <p className="text-sm text-white">
            <strong>{needsCountersign}</strong> document
            {needsCountersign === 1 ? " is" : "s are"} signed by the client and
            waiting on your countersignature.
          </p>
        </div>
      )}

      {contracts.length > 0 && (
        <div className="mb-4 space-y-3">
          <ListSearch
            value={query}
            onChange={setQuery}
            placeholder="Search by title, client or recipient..."
          />
          {presentTypes.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <TypeChip active={!type} onClick={() => setType(null)}>
                All
              </TypeChip>
              {presentTypes.map((t) => (
                <TypeChip key={t} active={type === t} onClick={() => setType(t)}>
                  {DOCUMENT_TYPE_PLURAL[t] ?? "Other"}
                </TypeChip>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="rounded-lg border border-white/10 bg-white/[0.02] overflow-hidden">
        {contracts.length === 0 ? (
          <EmptyState
            icon={FileSignature}
            title="No documents yet"
            description="Draft a contract, quotation, NDA or proposal and send it for signature."
            action={
              <Link to="/cpadmin/contracts/new">
                <Button size="sm">
                  <Plus className="size-4" />
                  New document
                </Button>
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                <TableHead className="text-white/60">Title</TableHead>
                <TableHead className="text-white/60">Type</TableHead>
                <TableHead className="text-white/60">Client</TableHead>
                <TableHead className="text-white/60">Status</TableHead>
                <TableHead className="text-white/60 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-white/10">
                  <TableCell colSpan={5} className="text-white/40 py-8 text-center">
                    No documents match this search.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((contract) => {
                const org = contract.organization as Organization | undefined;
                return (
                  <TableRow key={contract._id} className="border-white/10">
                    <TableCell>
                      <Link
                        to={`/cpadmin/contracts/${contract._id}`}
                        className="text-white font-medium hover:text-primary-bright transition-colors"
                      >
                        {contract.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-white/50">
                      {documentTypeLabel(contract.type)}
                    </TableCell>
                    <TableCell className="text-white/50">
                      {/* A document sent by link may have no organization yet — show who it went to instead. */}
                      {typeof org === "object" && org?.name
                        ? org.name
                        : (contract.recipient?.email ?? "—")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[contract.status]}>
                        {ADMIN_STATUS_LABEL[contract.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <RowActions contract={contract} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}

function TypeChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        active
          ? "border-[#0A84FF]/40 bg-[#0A84FF]/15 text-white"
          : "border-white/10 text-white/55 hover:border-white/20 hover:text-white",
      )}
    >
      {children}
    </button>
  );
}
