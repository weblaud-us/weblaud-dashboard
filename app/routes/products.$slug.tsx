import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Calendar,
  Check,
  ChevronRight,
  Cpu,
  HelpCircle,
  Info,
  Layers,
  Sparkles,
  Tag,
} from "lucide-react";
import type { Route } from "./+types/products.$slug";
import SectionBadge from "~/components/ui/section-badge";
import Discuss from "~/components/aboutUs/discuss";
import { IntentFaqItem } from "~/components/landing/IntentLandingPage";
import ProductBrandPanel from "~/components/products/ProductBrandPanel";
import {
  PRODUCTS_PATH,
  formatMoneyList,
  formatProductDate,
  getProduct,
  productOutboundUrl,
  productPath,
  products,
} from "~/data/products";
import { buildProductMeta } from "~/lib/product-schema";
import { useBlurAnimation } from "~/hooks/useBlurAnimation";
import { getBlurAnimationClasses } from "~/lib/animations";
import { cn } from "~/lib/utils";

export function headers() {
  return {
    "Cache-Control": "public, max-age=300, s-maxage=3600",
  };
}

export async function loader({ params }: Route.LoaderArgs) {
  const product = getProduct(params.slug);
  if (!product) {
    throw new Response("Not Found", { status: 404 });
  }
  return { product };
}

export function meta({ data }: Route.MetaArgs) {
  if (!data?.product) return [{ title: "Not Found" }];
  return buildProductMeta(data.product);
}

const PRIMARY_BUTTON =
  "inline-flex items-center gap-2 rounded-xl bg-primary-solid px-5 py-2.5 font-barlow text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-solid-hover";
const SECONDARY_BUTTON =
  "inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 font-barlow text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.07]";

function SectionHeading({
  id,
  icon,
  badge,
  title,
  intro,
}: {
  id?: string;
  icon: ReactNode;
  badge: string;
  title: string;
  intro?: string;
}) {
  return (
    <div className="max-w-2xl">
      <SectionBadge icon={icon} text={badge} color="#0a84ff" className="mb-3" />
      <h2 id={id} className="font-barlow text-2xl font-bold tracking-tight text-white sm:text-3xl">
        {title}
      </h2>
      {intro && <p className="mt-3 font-barlow text-sm leading-relaxed text-gray-400 sm:text-base">{intro}</p>}
    </div>
  );
}

export default function ProductDetailPage({ loaderData }: Route.ComponentProps) {
  const { product } = loaderData;
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const otherProducts = products.filter((p) => p.slug !== product.slug);
  const updated = formatProductDate(product.updatedAt);
  const productHost = new URL(product.productUrl).host;

  // Keyed on the slug so sections re-animate when moving between products.
  const [heroRef, isHeroVisible] = useBlurAnimation<HTMLDivElement>(0.1, false, product.slug);
  const [answerRef, isAnswerVisible] = useBlurAnimation<HTMLDivElement>(0.1, false, product.slug);
  const [builtRef, isBuiltVisible] = useBlurAnimation<HTMLDivElement>(0.1, false, product.slug);
  const [pricingRef, isPricingVisible] = useBlurAnimation<HTMLDivElement>(0.1, false, product.slug);
  const [engRef, isEngVisible] = useBlurAnimation<HTMLDivElement>(0.1, false, product.slug);
  const [faqRef, isFaqVisible] = useBlurAnimation<HTMLDivElement>(0.1, false, product.slug);

  return (
    <div className="relative min-h-screen overflow-hidden bg-black pb-4 pt-28 text-white sm:pt-32 md:pt-36">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute right-0 top-0 h-[500px] w-[500px] rounded-full blur-[140px]"
          style={{ backgroundColor: `${product.brand.accent}1a` }}
        />
        <div className="absolute bottom-0 left-0 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[120px]" />
      </div>

      <article className="relative z-10 mx-auto max-w-6xl space-y-16 px-4 sm:space-y-20 sm:px-6 lg:px-8">
        {/* Hero */}
        <header ref={heroRef} className={getBlurAnimationClasses(isHeroVisible)}>
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-1.5 font-barlow text-xs text-gray-500 sm:text-sm">
              <li>
                <Link to="/" className="transition-colors hover:text-white">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li>
                <Link to={PRODUCTS_PATH} className="transition-colors hover:text-white">
                  Products
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li aria-current="page" className="text-gray-300">
                {product.name}
              </li>
            </ol>
          </nav>

          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-12">
            <div>
              <SectionBadge
                icon={<Sparkles className="h-3.5 w-3.5" />}
                text="Built & run by Weblaud"
                badgeLabel={product.category}
                color="#0a84ff"
                className="mb-4"
              />
              {/* One H1 carrying the name and the search phrase ("AI receptionist
                  for dental practices"); the hidden colon keeps the extracted
                  text reading "LaudLine: AI receptionist…". */}
              <h1 className="font-barlow tracking-tight text-white">
                <span className="block text-4xl font-bold leading-[1.05] sm:text-5xl md:text-6xl">{product.name}</span>
                <span className="sr-only">: </span>
                <span className="mt-3 block text-xl font-semibold text-gray-200 sm:text-2xl">{product.tagline}</span>
              </h1>
              <p className="mt-4 max-w-xl font-barlow text-sm leading-relaxed text-gray-400 sm:text-base md:text-lg">
                {product.summary}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={productOutboundUrl(product, "product-hero")}
                  target="_blank"
                  rel="noopener"
                  className={PRIMARY_BUTTON}
                >
                  Visit {product.name}
                  <ArrowUpRight className="h-4 w-4 text-white/90" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
                <Link to="/contact" className={SECONDARY_BUTTON}>
                  Build something like this
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <p className="mt-5 font-barlow text-xs text-gray-500">
                Made by <Link to="/aboutus" className="underline-offset-2 hover:text-white hover:underline">Weblaud LLC</Link>
                {" · "}
                Updated <time dateTime={product.updatedAt}>{updated}</time>
              </p>
            </div>

            <ProductBrandPanel product={product} />
          </div>
        </header>

        {/* Direct answer + key facts: the block answer engines quote */}
        <section
          ref={answerRef}
          aria-labelledby="what-is"
          className={cn("grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.05fr]", getBlurAnimationClasses(isAnswerVisible))}
        >
          <div className="rounded-r-3xl border-l-4 border-primary bg-gradient-to-r from-primary/15 via-blue-900/10 to-transparent p-6 sm:p-8">
            <h2 id="what-is" className="mb-3 font-barlow text-xs font-bold uppercase tracking-widest text-primary">
              What is {product.name}?
            </h2>
            <p data-speakable className="font-barlow text-base font-medium leading-relaxed text-white sm:text-lg">
              {product.answer}
            </p>
            <h3 className="mb-2 mt-6 font-barlow text-xs font-bold uppercase tracking-widest text-primary">
              The problem it solves
            </h3>
            <p className="font-barlow text-sm leading-relaxed text-gray-300 sm:text-base">{product.problem}</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#1f1f1f] bg-[#0e0e0e]">
            <table className="w-full text-left font-barlow text-sm">
              <caption className="border-b border-white/[0.06] px-5 py-3.5 text-left font-mono text-xs uppercase tracking-wider text-gray-500">
                {product.name} at a glance
              </caption>
              <tbody className="divide-y divide-white/[0.05]">
                {product.atAGlance.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="w-[38%] px-5 py-3 align-top font-medium text-gray-400">
                      {row.label}
                    </th>
                    <td className="px-5 py-3 font-semibold text-white">{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* What it does */}
        <section ref={builtRef} aria-labelledby="features" className={cn("space-y-8", getBlurAnimationClasses(isBuiltVisible))}>
          <SectionHeading
            id="features"
            icon={<Layers className="h-3.5 w-3.5" />}
            badge="Features"
            title={`What ${product.name} does`}
          />
          <ul className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
            {product.whatWeBuilt.map((card, idx) => (
              <li
                key={card.title}
                className="group rounded-2xl border border-[#1f1f1f] bg-[#0e0e0e] p-6 transition-all duration-500 hover:-translate-y-1 hover:border-primary/40"
              >
                <span className="font-mono text-xs font-bold text-white/25 transition-colors group-hover:text-primary">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <h3 className="mb-2 mt-3 font-barlow text-base font-bold text-white sm:text-lg">{card.title}</h3>
                <p className="font-barlow text-sm leading-relaxed text-gray-400">{card.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Pricing */}
        <section ref={pricingRef} aria-labelledby="pricing" className={cn("space-y-8", getBlurAnimationClasses(isPricingVisible))}>
          <SectionHeading
            id="pricing"
            icon={<Tag className="h-3.5 w-3.5" />}
            badge="Pricing"
            title={`How much does ${product.name} cost?`}
            intro={`${product.fromPrice}. ${product.trial}.`}
          />
          <ul className={cn("grid grid-cols-1 gap-4 sm:gap-5", product.plans.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2")}>
            {product.plans.map((plan) => (
              <li
                key={plan.name}
                className={cn(
                  "relative flex flex-col rounded-2xl border bg-[#0e0e0e] p-6",
                  plan.recommended ? "border-primary/50" : "border-[#1f1f1f]",
                )}
              >
                {plan.recommended && (
                  <span className="absolute right-5 top-5 inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary">
                    <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                    Popular
                  </span>
                )}
                <h3 className="font-barlow text-lg font-bold text-white">{plan.name}</h3>
                <p className="mt-1 font-barlow text-sm text-gray-400">{plan.summary}</p>
                <p className="mt-4 font-barlow text-2xl font-bold text-white">
                  {formatMoneyList(plan.monthly)}
                  <span className="ml-1 text-sm font-medium text-gray-400">a month</span>
                </p>
                {plan.oneTime && (
                  <p className="mt-1 font-barlow text-sm text-gray-400">
                    plus {formatMoneyList(plan.oneTime)} one-time onboarding
                  </p>
                )}
                <ul className="mt-5 space-y-2">
                  {plan.includes.map((item) => (
                    <li key={item} className="flex items-start gap-2 font-barlow text-sm text-gray-300">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className="flex gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <div className="space-y-1.5 font-barlow text-sm leading-relaxed text-gray-400">
              {product.pricingNotes.map((note) => (
                <p key={note}>{note}</p>
              ))}
              <p>
                Prices as listed on{" "}
                <a
                  href={productOutboundUrl(product, "pricing-source")}
                  target="_blank"
                  rel="noopener"
                  className="text-primary underline-offset-2 hover:underline"
                >
                  {productHost}
                </a>{" "}
                on <time dateTime={product.updatedAt}>{updated}</time>. Check the product site for current pricing.
              </p>
            </div>
          </div>
        </section>

        {/* Under the hood */}
        <section ref={engRef} aria-labelledby="engineering" className={cn("space-y-8", getBlurAnimationClasses(isEngVisible))}>
          <SectionHeading
            id="engineering"
            icon={<Cpu className="h-3.5 w-3.5" />}
            badge="Under the hood"
            title={`How Weblaud engineered ${product.name}`}
            intro={`The engineering behind ${product.name} is the same work we do for client platforms.`}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {product.engineering.map((item) => (
              <div key={item.title} className="flex gap-4 rounded-2xl border border-[#1f1f1f] bg-[#0e0e0e] p-5 sm:p-6">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <div>
                  <h3 className="mb-1.5 font-barlow text-base font-bold text-white">{item.title}</h3>
                  <p className="font-barlow text-sm leading-relaxed text-gray-400">{item.body}</p>
                </div>
              </div>
            ))}
          </div>

          <div>
            <h3 className="mb-3 font-mono text-xs uppercase tracking-wider text-gray-500">
              Capabilities &amp; integrations
            </h3>
            <ul className="flex flex-wrap gap-2">
              {product.stack.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 font-barlow text-xs text-gray-300 sm:text-sm"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Build-for-you CTA: where proof turns into a project */}
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-primary/25 bg-gradient-to-r from-primary/15 via-blue-900/10 to-transparent p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-xl">
              <h2 className="font-barlow text-xl font-bold tracking-tight text-white sm:text-2xl">
                Want something like {product.name} for your business?
              </h2>
              <p className="mt-2 font-barlow text-sm leading-relaxed text-gray-400 sm:text-base">{product.ctaPitch}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/contact" className={PRIMARY_BUTTON}>
                <Calendar className="h-4 w-4 text-white/90" aria-hidden="true" />
                Discuss your project
              </Link>
              <Link to="/solutions/ai-integration" className={SECONDARY_BUTTON}>
                <Cpu className="h-4 w-4 text-white/90" aria-hidden="true" />
                AI integration services
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ: answers stay in the DOM when collapsed, so crawlers read all of them */}
        <section ref={faqRef} aria-labelledby="faq" className={cn("space-y-6", getBlurAnimationClasses(isFaqVisible))}>
          <SectionHeading
            id="faq"
            icon={<HelpCircle className="h-3.5 w-3.5" />}
            badge="Common questions"
            title={`${product.name} FAQ`}
          />
          <ul className="space-y-4">
            {product.faqs.map((faq, idx) => (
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

        {/* More products */}
        {otherProducts.length > 0 && (
          <nav aria-labelledby="more-products" className="space-y-5">
            <h2 id="more-products" className="font-barlow text-xl font-bold tracking-tight text-white sm:text-2xl">
              More products from Weblaud
            </h2>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {otherProducts.map((other) => (
                <li key={other.slug}>
                  <Link
                    to={productPath(other.slug)}
                    viewTransition
                    className="group flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0e0e] px-4 py-3.5 font-barlow transition-colors duration-300 hover:border-primary/40"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-white">{other.name}</span>
                      <span className="block text-xs text-gray-400">{other.tagline}</span>
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to={PRODUCTS_PATH}
                  className="group flex h-full items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0e0e0e] px-4 py-3.5 font-barlow text-sm text-gray-200 transition-colors duration-300 hover:border-primary/40 hover:text-white"
                >
                  All products
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            </ul>
          </nav>
        )}
      </article>

      <Discuss />
    </div>
  );
}
