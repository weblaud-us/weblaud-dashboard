import { RecordFilters, useAttentionFilter } from "~/components/admin/attention-filter";
import { matchesSearch } from "~/lib/attention";
import { ConfirmAction } from "~/components/admin/confirm-action";
import { Link } from "react-router";
import type { Route } from "./+types/index";
import { apiFetch, ApiError } from "~/lib/api.server";
import { callAdminApi } from "~/lib/session.server";
import type { Contract, Organization } from "~/lib/types";
import { ADMIN_STATUS_LABEL, STATUS_VARIANT, documentTypeLabel } from "~/lib/documents";
import { Button } from "~/components/ui/button";
import { Badge } from "~/components/ui/badge";
import { AdminPageHeader } from "~/components/admin/page-header";
import { EmptyState } from "~/components/admin/empty-state";
import { FileSignature, Plus, Ban, Pencil, Eye, PenLine } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";

type ContractRow = Pick<Contract, "_id" | "title" | "status" | "type"> & {
  organization: Pick<Organization, "_id" | "name"> | null;
  recipient?: { email?: string };
};

export async function loader({ request }: Route.LoaderArgs) {
  const contracts = await callAdminApi(request, (accessToken) =>
    apiFetch<ContractRow[]>("/contracts?view=list", { accessToken }),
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

function RowActions({ contract }: { contract: ContractRow }) {
  const terminal = contract.status === "accepted" || contract.status === "void";

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button asChild size="sm" variant="ghost">
        <Link to={`/cpadmin/contracts/${contract._id}`}>
          <Eye className="size-3.5" />
          View
        </Link>
      </Button>
      {/*
        Sending now asks how (portal or secure link) and to whom, so it lives
        on the detail page rather than as a one-click row action.
      */}
      {contract.status === "client_signed" && (
        <Button asChild size="sm" variant="outline">
          <Link to={`/cpadmin/contracts/${contract._id}`}>
            <PenLine className="size-3.5" />
            Countersign
          </Link>
        </Button>
      )}
      {contract.status === "draft" && (
        <Button asChild size="sm" variant="ghost">
          <Link to={`/cpadmin/contracts/${contract._id}/edit`}>
            <Pencil className="size-3.5" />
            Edit
          </Link>
        </Button>
      )}
      {!terminal && (
        <ConfirmAction
          id={contract._id}
          intent="void"
          label="Void document"
          title="Void document?"
          description={`This withdraws “${contract.title}” and prevents further signatures.`}
        >
          <Ban className="size-3.5" /> Void
        </ConfirmAction>
      )}
    </div>
  );
}

export default function AdminContractsIndex({ loaderData }: Route.ComponentProps) {
  const { contracts } = loaderData;
  const filters = useAttentionFilter("contracts");
  const { query, status, type } = filters;

  const needsCountersign = contracts.filter((c) => c.status === "client_signed").length;
  const presentTypes = Array.from(new Set(contracts.map((c) => c.type ?? "contract")));

  const filtered = contracts
    .filter((item) => !status || item.status === status)
    .filter((c) => {
      if (type && (c.type ?? "contract") !== type) return false;
      return matchesSearch(query, c.title, c.organization?.name, c.recipient?.email);
    });

  return (
    <div>
      <AdminPageHeader
        title="Documents"
        description="Contracts, quotations, NDAs and proposals clients review and sign."
        actions={
          <Button asChild>
            <Link to="/cpadmin/contracts/new">
              <Plus className="size-4" />
              New document
            </Link>
          </Button>
        }
      />

      {needsCountersign > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 rounded-lg border border-primary/25 bg-primary/[0.07] px-4 py-3">
          <p className="text-sm text-foreground">
            <strong>{needsCountersign}</strong> document
            {needsCountersign === 1 ? " is" : "s are"} signed by the client and waiting on your
            countersignature.
          </p>
          {(status !== "client_signed" || type || query) && (
            <button
              type="button"
              className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
              onClick={() => filters.reset("client_signed")}
            >
              Review documents
            </button>
          )}
        </div>
      )}

      {contracts.length > 0 && (
        <RecordFilters
          filters={filters}
          placeholder="Title, client or recipient"
          shown={filtered.length}
          total={contracts.length}
          types={presentTypes}
        />
      )}

      <div className="rounded-xl border border-border bg-card shadow-surface overflow-hidden">
        {contracts.length === 0 ? (
          <EmptyState
            icon={FileSignature}
            title="No documents yet"
            description="Draft a contract, quotation, NDA or proposal and send it for signature."
            action={
              <Button asChild size="sm">
                <Link to="/cpadmin/contracts/new">
                  <Plus className="size-4" />
                  New document
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-ink-secondary">Title</TableHead>
                <TableHead className="text-ink-secondary">Type</TableHead>
                <TableHead className="text-ink-secondary">Client</TableHead>
                <TableHead className="text-ink-secondary">Status</TableHead>
                <TableHead className="text-ink-secondary text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow className="border-border">
                  <TableCell colSpan={5} className="text-muted-foreground py-8 text-center">
                    No results match these filters.
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((contract) => {
                const org = contract.organization;
                return (
                  <TableRow key={contract._id} className="border-border">
                    <TableCell mobileLabel="Title">
                      <Link
                        to={`/cpadmin/contracts/${contract._id}`}
                        className="text-foreground font-medium hover:text-primary-bright transition-colors"
                      >
                        {contract.title}
                      </Link>
                    </TableCell>
                    <TableCell mobileLabel="Type" detail className="text-muted-foreground">
                      {documentTypeLabel(contract.type)}
                    </TableCell>
                    <TableCell mobileLabel="Client" detail className="text-muted-foreground">
                      {/* A document sent by link may have no organization yet — show who it went to instead. */}
                      {typeof org === "object" && org?.name
                        ? org.name
                        : (contract.recipient?.email ?? "—")}
                    </TableCell>
                    <TableCell mobileLabel="Status">
                      <Badge variant={STATUS_VARIANT[contract.status]}>
                        {ADMIN_STATUS_LABEL[contract.status]}
                      </Badge>
                    </TableCell>
                    <TableCell mobileLabel="Actions" className="text-right">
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
