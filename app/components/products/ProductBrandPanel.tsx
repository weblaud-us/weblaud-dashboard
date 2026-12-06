import { cn } from "~/lib/utils";
import { PRODUCT_STATUS_LABEL, type Product } from "~/data/products";

/**
 * The product's own brand, shown as a dark "app window" in both site themes.
 * `wl-on-accent` pins --color-white to real white in light mode, so the
 * white/opacity classes inside keep reading as light-on-dark.
 */
export default function ProductBrandPanel({
  product,
  compact = false,
  className,
}: {
  product: Product;
  compact?: boolean;
  className?: string;
}) {
  const { accent, accentSoft, surface } = product.brand;

  return (
    <div
      className={cn(
        "wl-on-accent relative overflow-hidden rounded-2xl border border-white/10 text-white shadow-2xl",
        className,
      )}
      style={{
        backgroundColor: surface,
        boxShadow: `0 24px 60px -24px ${accent}55`,
      }}
    >
      {/* Brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full blur-[90px]"
        style={{ backgroundColor: `${accent}40` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-10 h-56 w-56 rounded-full blur-[90px]"
        style={{ backgroundColor: `${accentSoft}33` }}
      />

      {/* Window chrome */}
      <div className="relative flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </div>
        <span className="truncate font-mono text-[10px] text-white/45">
          {new URL(product.productUrl).host}
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider"
          style={{ borderColor: `${accent}66`, color: accent }}
        >
          <span className="relative flex h-1.5 w-1.5">
            {product.status === "live" && (
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none"
                style={{ backgroundColor: accent }}
              />
            )}
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
          </span>
          {PRODUCT_STATUS_LABEL[product.status]}
        </span>
      </div>

      <div className={cn("relative", compact ? "p-5" : "p-6 sm:p-8")}>
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">{product.category}</p>
        <p
          className={cn(
            "mt-2 font-barlow font-bold tracking-tight",
            compact ? "text-3xl" : "text-4xl sm:text-5xl",
          )}
        >
          {product.name}
          <span style={{ color: accent }}>.</span>
        </p>
        <p className={cn("mt-1 font-barlow text-white/70", compact ? "text-sm" : "text-base")}>{product.tagline}</p>

        <ol className={cn("relative space-y-2.5", compact ? "mt-5" : "mt-7")}>
          {product.flow.map((step, index) => (
            <li
              key={step}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold"
                style={{ backgroundColor: `${accent}22`, color: accent }}
              >
                {index + 1}
              </span>
              <span className="font-barlow text-xs text-white/85 sm:text-sm">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
