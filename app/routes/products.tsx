import { useState } from "react";
import { Link } from "react-router";
import { Boxes, Calendar, Calculator, HelpCircle, Rocket, ServerCog, ShieldCheck } from "lucide-react";
import type { Route } from "./+types/products";
import SectionBadge from "~/components/ui/section-badge";
import Discuss from "~/components/aboutUs/discuss";
import ProductCard from "~/components/products/ProductCard";
import { IntentFaqItem } from "~/components/landing/IntentLandingPage";
import { PRODUCTS_INDEX_FAQS, PRODUCTS_UPDATED_AT, formatProductDate, productPath, products } from "~/data/products";
import { buildProductsIndexMeta } from "~/lib/product-schema";
import { useBlurAnimation } from "~/hooks/useBlurAnimation";
import { getBlurAnimationClasses } from "~/lib/animations";

export function headers() {
  return {
    "Cache-Control": "public, max-age=300, s-maxage=3600",
  };
}

export function meta(_: Route.MetaArgs) {
  return buildProductsIndexMeta(products);
}

const PROOF_POINTS = [
  {
    icon: Rocket,
    title: "Live, not a prototype",
    body: "Not concept videos or demo apps. Each product is in market with self-serve signup, paid plans, onboarding and support.",
  },
  {
    icon: ServerCog,
    title: "We run what we build",
    body: "Hosting, uptime, integrations, billing and support are ours to handle. That's the same responsibility we take on for client platforms.",
  },
  {
    icon: ShieldCheck,
    title: "Production AI, with guardrails",
    body: "Real-time voice, multi-agent workflows, human approval steps and regional data hosting, all built for real users rather than for demos.",
  },
];

export default function ProductsPage() {
  const [heroRef, isHeroVisible] = useBlurAnimation<HTMLDivElement>();
  const [gridRef, isGridVisible] = useBlurAnimation<HTMLDivElement>();
  const [proofRef, isProofVisible] = useBlurAnimation<HTMLDivElement>();
  const [faqRef, isFaqVisible] = useBlurAnimation<HTMLDivElement>();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="relative min-h-screen overflow-hidden bg-black pb-4 pt-28 text-white sm:pt-32 md:pt-36">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute right-0 top-0 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute bottom-0 left-0 h-[500px] w-[500px] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl space-y-16 px-4 sm:space-y-20 sm:px-6 lg:px-8">
        <header ref={heroRef} className={`mx-auto max-w-3xl text-center ${getBlurAnimationClasses(isHeroVisible)}`}>
          <SectionBadge
            icon={<Boxes className="h-3.5 w-3.5" />}
            text="Our Products"
            badgeLabel="Built & run by Weblaud"
            color="#0a84ff"
            className="mb-4"
          />
          <h1 className="mb-5 font-barlow text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl md:text-5xl lg:text-6xl">
            AI products we build <span className="text-primary">and run ourselves.</span>
          </h1>
          {/* Entity-defining summary: the sentence answer engines quote for
              "what products does Weblaud make?" */}
          <p
            data-speakable
            className="mx-auto max-w-2xl font-barlow text-sm leading-relaxed text-gray-400 sm:text-base md:text-lg"
          >
            Alongside client work, Weblaud LLC designs, ships and operates its own AI software:{" "}
            {products.map((product, index) => (
              <span key={product.slug}>
                {index > 0 && (index === products.length - 1 ? " and " : ", ")}
                <Link to={productPath(product.slug)} className="font-semibold text-white hover:text-primary">
                  {product.name}
                </Link>{" "}
                ({product.tagline}, {product.markets.join(", ")})
              </span>
            ))}
            . Each one is live, with its own signup, billing and support, and is run by the same team that builds client
            platforms.
          </p>
          <p className="mt-4 font-barlow text-xs text-gray-500">
            Updated <time dateTime={PRODUCTS_UPDATED_AT}>{formatProductDate(PRODUCTS_UPDATED_AT)}</time>
          </p>
        </header>

        <section
          ref={gridRef}
          aria-label="Products"
          className={`grid grid-cols-1 gap-6 lg:grid-cols-2 ${getBlurAnimationClasses(isGridVisible)}`}
        >
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </section>

        <section ref={proofRef} className={`space-y-8 ${getBlurAnimationClasses(isProofVisible)}`}>
          <div className="max-w-2xl">
            <h2 className="font-barlow text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Why our own products matter to you
            </h2>
            <p className="mt-3 font-barlow text-sm leading-relaxed text-gray-400 sm:text-base">
              Anyone can show a demo. Running software people rely on and pay for is a different job, and it's the
              job we take on when we build for you.
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PROOF_POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="rounded-2xl border border-[#1f1f1f] bg-[#0e0e0e] p-6">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]">
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                </div>
                <h3 className="mb-2 font-barlow text-base font-bold text-white sm:text-lg">{title}</h3>
                <p className="font-barlow text-sm leading-relaxed text-gray-400">{body}</p>
              </li>
            ))}
          </ul>

          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-primary/25 bg-gradient-to-r from-primary/15 via-blue-900/10 to-transparent p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-xl">
              <h2 className="font-barlow text-xl font-bold tracking-tight text-white sm:text-2xl">
                Have a product idea like these?
              </h2>
              <p className="mt-2 font-barlow text-sm leading-relaxed text-gray-400 sm:text-base">
                We'll scope it, build it and help you run it, with the same stack and the same team behind our own
                products.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-primary-solid px-5 py-2.5 font-barlow text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-solid-hover"
              >
                <Calendar className="h-4 w-4 text-white/90" aria-hidden="true" />
                Discuss your product
              </Link>
              <Link
                to="/calculator"
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 font-barlow text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.07]"
              >
                <Calculator className="h-4 w-4 text-white/90" aria-hidden="true" />
                Estimate the cost
              </Link>
            </div>
          </div>
        </section>

        <section ref={faqRef} aria-labelledby="faq" className={`space-y-6 ${getBlurAnimationClasses(isFaqVisible)}`}>
          <div>
            <SectionBadge
              icon={<HelpCircle className="h-3.5 w-3.5" />}
              text="Common questions"
              color="#0a84ff"
              className="mb-3"
            />
            <h2 id="faq" className="font-barlow text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Questions about Weblaud's products
            </h2>
          </div>
          <ul className="space-y-4">
            {PRODUCTS_INDEX_FAQS.map((faq, idx) => (
              <IntentFaqItem
                key={faq.question}
                item={faq}
                number={String(idx + 1).padStart(2, "0")}
                isOpen={openFaq === idx}
                onToggle={() => setOpenFaq(openFaq === idx ? null : idx)}
              />
            ))}
          </ul>
        </section>
      </div>

      <Discuss />
    </div>
  );
}
