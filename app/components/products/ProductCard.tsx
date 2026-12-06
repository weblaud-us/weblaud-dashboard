import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, Globe2, Users } from "lucide-react";
import ProductBrandPanel from "./ProductBrandPanel";
import { productOutboundUrl, productPath, type Product } from "~/data/products";

export default function ProductCard({ product }: { product: Product }) {
  return (
    <article className="group flex h-full flex-col rounded-3xl border border-[#1f1f1f] bg-[#0e0e0e] p-3 transition-colors duration-300 hover:border-primary/40">
      <ProductBrandPanel product={product} compact />

      <div className="flex flex-1 flex-col px-3 pb-3 pt-5">
        <p className="font-barlow text-sm leading-relaxed text-gray-400 sm:text-[15px]">{product.summary}</p>

        <dl className="mt-5 grid grid-cols-1 gap-2.5 font-barlow text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="sr-only">Built for</dt>
              <dd className="text-gray-300">{product.audience}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <dt className="sr-only">Markets</dt>
              <dd className="text-gray-300">{product.markets.join(", ")}</dd>
            </div>
          </div>
        </dl>

        <p className="mt-4 font-barlow text-xs text-gray-500 sm:text-sm">
          {product.fromPrice} · {product.trial}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
          <Link
            to={productPath(product.slug)}
            viewTransition
            className="inline-flex items-center gap-2 rounded-xl bg-primary-solid px-4 py-2.5 font-barlow text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-solid-hover"
          >
            How we built it
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <a
            href={productOutboundUrl(product, "products-index")}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 font-barlow text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.07]"
          >
            Visit {product.name}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </article>
  );
}
