import { useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { X } from "lucide-react";
import { attentionFilters, attentionStatus, type AttentionList } from "~/lib/attention";
import { DOCUMENT_TYPES, DOCUMENT_TYPE_PLURAL, type ContractType } from "~/lib/types";
import { ListSearch } from "./list-search";

export function useAttentionFilter(list: AttentionList) {
  // Keep free text (including client names and email addresses) out of URLs.
  const [query, setQuery] = useState("");
  const [params, setParams] = useSearchParams();
  const status = attentionStatus(list, params.get("status"));

  const documents = list === "contracts" || list === "documents";
  const type = documents ? DOCUMENT_TYPES.find((t) => t === params.get("type")) : undefined;

  function update(value: string, kind?: ContractType) {
    const next = new URLSearchParams(params);
    if (value) next.set("status", value);
    else next.delete("status");
    if (documents) {
      if (kind) next.set("type", kind);
      else next.delete("type");
    }
    if (params.toString() !== next.toString()) setParams(next, { preventScrollReset: true });
  }

  function reset(value = "") {
    setQuery("");
    update(value);
  }
  return {
    query,
    setQuery,
    status,
    type,
    reset,
    setStatus: (value: string) => update(value, type),
    setType: (kind?: ContractType) => update(status, kind),
    options: attentionFilters[list],
  };
}

export function RecordFilters({
  filters,
  placeholder,
  shown,
  total,
  types,
  available,
}: {
  filters: ReturnType<typeof useAttentionFilter>;
  placeholder: string;
  shown: number;
  total: number;
  types?: ContractType[];
  available?: Set<string>;
}) {
  const { query, setQuery, status, setStatus, options, type, setType } = filters;
  const active = !!(query || status || type);
  const searchInput = useRef<HTMLInputElement>(null);
  return (
    <div className="mb-4 space-y-2" role="search" aria-label="Filter records">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ListSearch
          inputRef={searchInput}
          value={query}
          onChange={setQuery}
          placeholder={placeholder}
        />
        <label className="flex min-w-0 w-full items-center gap-3 text-sm font-medium sm:w-auto">
          <span className="w-11">Status</span>
          <select
            className="min-w-0 flex-1 rounded-lg border bg-card px-3 py-2 font-normal sm:max-w-64"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {Object.entries(options).map(([value, label]) =>
              !available || available.has(value) || value === status ? (
                <option value={value} key={value}>
                  {label}
                </option>
              ) : null,
            )}
          </select>
        </label>
      </div>
      {types && (types.length > 1 || type) && (
        <>
          <label className="flex min-w-0 items-center gap-3 text-sm font-medium sm:hidden">
            <span className="w-11">Type</span>
            <select
              className="min-w-0 flex-1 rounded-lg border bg-card px-3 py-2 font-normal"
              value={type ?? ""}
              onChange={(e) => setType(DOCUMENT_TYPES.find((t) => t === e.target.value))}
            >
              <option value="">All types</option>
              {types.map((value) => (
                <option key={value} value={value}>
                  {DOCUMENT_TYPE_PLURAL[value]}
                </option>
              ))}
              {type && !types.includes(type) && (
                <option value={type}>{DOCUMENT_TYPE_PLURAL[type]}</option>
              )}
            </select>
          </label>
          <div className="hidden sm:flex flex-wrap gap-2" role="group" aria-label="Document type">
            {[undefined, ...types].map((value) => (
              <button
                type="button"
                key={value ?? "all"}
                aria-pressed={type === value}
                onClick={() => setType(value)}
                className="min-h-11 sm:min-h-9 rounded-full border px-3 text-sm text-muted-foreground hover:border-primary/40 aria-pressed:border-primary/40 aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                {value ? DOCUMENT_TYPE_PLURAL[value] : "All types"}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm" hidden={!active}>
        <span role="status" className="text-muted-foreground">
          {shown} of {total} shown
        </span>
        <button
          type="button"
          className="inline-flex items-center gap-1 min-h-11 text-primary hover:underline"
          onClick={(event) => {
            filters.reset();
            if (event.detail === 0) searchInput.current?.focus();
          }}
        >
          <X size={15} aria-hidden /> Clear filters
        </button>
      </div>
    </div>
  );
}
