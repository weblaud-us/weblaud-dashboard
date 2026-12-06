import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PRODUCTS_INDEX_FAQS,
  PRODUCTS_PATH,
  formatMoney,
  getProduct,
  productNavLinks,
  productOutboundUrl,
  productPath,
  products,
} from "./products";
import { PRODUCT_LINKS, productsForLandingPath } from "./product-links";
import { LANDING_LINKS } from "./landing/links";
import { ORGANIZATION_ID, buildProductMeta, buildProductsIndexMeta } from "~/lib/product-schema";
import { loader as sitemapLoader } from "~/routes/sitemap.xml";

const wordCount = (text: string) => text.trim().split(/\s+/).length;

describe("product catalog", () => {
  it("has unique slugs", () => {
    const slugs = products.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("matches the lightweight nav list in product-links.ts", () => {
    expect(PRODUCT_LINKS.map(({ slug, name, tagline }) => ({ slug, name, tagline }))).toEqual(
      products.map(({ slug, name, tagline }) => ({ slug, name, tagline })),
    );
  });

  it.each(products)("$slug has the content a detail page needs", (product) => {
    expect(product.slug).toMatch(/^[a-z0-9-]+$/);
    expect(product.productUrl).toMatch(/^https:\/\//);
    expect(product.name && product.tagline && product.summary && product.problem).toBeTruthy();
    expect(product.markets.length).toBeGreaterThan(0);
    expect(product.whatWeBuilt.length).toBeGreaterThan(0);
    expect(product.engineering.length).toBeGreaterThan(0);
    expect(product.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it.each(products)("$slug is answer-engine ready", (product) => {
    // A direct answer that names the product and its maker and stands alone.
    expect(product.answer.startsWith(`${product.name} is `)).toBe(true);
    expect(product.answer).toContain("Weblaud LLC");
    expect(wordCount(product.answer)).toBeGreaterThanOrEqual(35);
    expect(wordCount(product.answer)).toBeLessThanOrEqual(80);
    // FAQs are real questions, and the first defines the product.
    expect(product.faqs.length).toBeGreaterThanOrEqual(5);
    for (const faq of product.faqs) expect(faq.question.endsWith("?")).toBe(true);
    expect(product.faqs[0].question).toBe(`What is ${product.name}?`);
    expect(product.atAGlance.some((row) => row.label === "Made by")).toBe(true);
  });

  it.each(products)("$slug has consistent pricing", (product) => {
    expect(product.plans.length).toBeGreaterThan(0);
    for (const plan of product.plans) {
      expect(plan.monthly.length).toBeGreaterThan(0);
      for (const price of plan.monthly) expect(price.amount).toBeGreaterThan(0);
      if (plan.oneTime) {
        expect(plan.oneTime.map((p) => p.currency)).toEqual(plan.monthly.map((p) => p.currency));
      }
    }
    // The headline "from" price is the cheapest plan's first price.
    expect(product.fromPrice).toContain(formatMoney(product.plans[0].monthly[0]));
  });

  it.each(products)("$slug has SEO-sized meta and a share image", (product) => {
    expect(product.metaTitle.length).toBeLessThanOrEqual(60);
    expect(product.metaDescription.length).toBeGreaterThanOrEqual(110);
    expect(product.metaDescription.length).toBeLessThanOrEqual(160);
    expect(existsSync(path.resolve(__dirname, `../../public/og/products/${product.slug}.png`))).toBe(true);
  });

  it("looks products up by slug", () => {
    expect(getProduct("laudline")?.name).toBe("LaudLine");
    expect(getProduct("nope")).toBeUndefined();
    expect(getProduct(undefined)).toBeUndefined();
  });

  it("lists every product and the index in the nav dropdown", () => {
    const hrefs = productNavLinks().map((link) => link.href);
    for (const product of products) expect(hrefs).toContain(productPath(product.slug));
    expect(hrefs).toContain(PRODUCTS_PATH);
  });

  it("links products only from landing pages that exist, and every product from one", () => {
    const landingPaths = new Set(LANDING_LINKS.map((l) => l.path));
    for (const link of PRODUCT_LINKS) {
      for (const p of link.relatedLandingPaths) expect(landingPaths.has(p)).toBe(true);
    }
    expect(productsForLandingPath("/solutions/ai-integration").length).toBe(products.length);
  });

  it("tags outbound links for attribution without dropping the product URL", () => {
    const url = new URL(productOutboundUrl(products[0], "test"));
    expect(url.origin).toBe(new URL(products[0].productUrl).origin);
    expect(url.searchParams.get("utm_source")).toBe("weblaud.com");
    expect(url.searchParams.get("utm_content")).toBe("test");
  });

  it("names every product in the index FAQ", () => {
    for (const product of products) expect(PRODUCTS_INDEX_FAQS[0].answer).toContain(product.name);
  });
});

type MetaEntry = Record<string, unknown>;
const graphOf = (meta: MetaEntry[]) => {
  const ld = meta.find((m) => "script:ld+json" in m)!["script:ld+json"] as { "@graph": MetaEntry[] };
  return ld["@graph"];
};

describe("product structured data", () => {
  it.each(products)("$slug emits a connected graph", (product) => {
    const meta = buildProductMeta(product) as MetaEntry[];
    const graph = graphOf(meta);
    const types = graph.map((node) => node["@type"]).flat();
    expect(types).toEqual(expect.arrayContaining(["WebPage", "SoftwareApplication", "FAQPage", "BreadcrumbList"]));

    const app = graph.find((n) => n["@type"] === "SoftwareApplication")!;
    expect(app.creator).toEqual({ "@id": ORGANIZATION_ID });
    const offers = app.offers as MetaEntry[];
    expect(offers.length).toBe(product.plans.reduce((n, plan) => n + plan.monthly.length, 0));

    const page = graph.find((n) => Array.isArray(n["@type"]) && (n["@type"] as string[]).includes("WebPage"))!;
    expect(page.mainEntity).toEqual({ "@id": app["@id"] });
    expect(page.dateModified).toBe(product.updatedAt);

    const faq = graph.find((n) => n["@type"] === "FAQPage")!;
    expect((faq.mainEntity as unknown[]).length).toBe(product.faqs.length);

    expect(meta).toContainEqual({ tagName: "link", rel: "canonical", href: `https://weblaud.com${productPath(product.slug)}` });
    expect(JSON.stringify(meta)).not.toContain("undefined");
  });

  it("emits a collection page, list and FAQ for the index", () => {
    const graph = graphOf(buildProductsIndexMeta(products) as MetaEntry[]);
    const types = graph.map((node) => node["@type"]);
    expect(types).toEqual(expect.arrayContaining(["CollectionPage", "ItemList", "FAQPage", "BreadcrumbList"]));
    const list = graph.find((n) => n["@type"] === "ItemList")!;
    expect(list.numberOfItems).toBe(products.length);
  });
});

describe("sitemap", () => {
  it("includes the products index and every product page with lastmod", async () => {
    const response = (await sitemapLoader({
      request: new Request("https://weblaud.com/sitemap.xml"),
      params: {},
      context: {},
    } as Parameters<typeof sitemapLoader>[0])) as Response;
    const xml = await response.text();
    expect(xml).toContain("https://weblaud.com/products</loc>");
    for (const product of products) {
      expect(xml).toMatch(
        new RegExp(`https://weblaud.com${productPath(product.slug)}</loc>\\s*<lastmod>${product.updatedAt}</lastmod>`),
      );
    }
  });
});
