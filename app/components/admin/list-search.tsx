import type { Ref } from "react";
import { Search } from "lucide-react";
import { cn } from "~/lib/utils";

interface ListSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}

export function ListSearch({
  value,
  inputRef,
  onChange,
  placeholder = "Search...",
  className,
}: ListSearchProps) {
  return (
    <div className={cn("relative w-full sm:max-w-sm", className)}>
      <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border bg-card shadow-surface py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none transition-colors"
      />
    </div>
  );
}
