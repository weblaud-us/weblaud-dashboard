/**
 * Products Weblaud builds and runs itself (the /products group).
 *
 * Each entry does two jobs: it presents the product, and it is proof for
 * agency clients that we ship and operate production AI SaaS. To add a
 * product, append an entry here AND its name/tagline in product-links.ts.
 * The nav dropdown, footer, /products index, detail page, sitemap and
 * llms.txt all read from these two lists.
 *
 * Copy rules:
 * - State only what the live product site states. No invented metrics,
 *   customer counts, ratings or testimonials.
 * - Prices are copied from the product site; bump `updatedAt` whenever you
 *   re-check them (it feeds the page's "Updated" date and sitemap lastmod).
 * - `answer` and FAQ answers must read correctly on their own: answer
 *   engines quote them without the surrounding page.
 */

export { PRODUCTS_PATH, productPath, productNavLinks } from "./product-links";

export type ProductStatus = "live" | "beta" | "coming-soon";
export type Currency = "AUD" | "GBP" | "EUR" | "BDT";
export type Money = { amount: number; currency: Currency };
export type ProductCard = { title: string; body: string };

export type ProductPlan = {
  name: string;
  summary: string;
  /** Monthly price, one entry per currency/region. */
  monthly: Money[];
  /** One-time setup or onboarding fee, same currencies as `monthly`. */
  oneTime?: Money[];
  includes: string[];
  recommended?: boolean;
};

export type Product = {
  slug: string;
  name: string;
  /** Short line used in the nav dropdown, cards and the H1. */
  tagline: string;
  /** Hero subhead: what it does, in one or two sentences. */
  summary: string;
  /** Self-contained 40–70 word definition ("What is X?") for answer engines. */
  answer: string;
  /** Small label above the name, e.g. "Voice AI · Dental". */
  category: string;
  status: ProductStatus;
  /** ISO date the content (especially pricing) was last checked. */
  updatedAt: string;
  /** Public product site. Opened in a new tab. */
  productUrl: string;
  audience: string;
  markets: string[];
  /** Display string, e.g. "From A$549 / £279 / €329 a month". */
  fromPrice: string;
  trial: string;
  /** Key facts table: short label → short value. */
  atAGlance: { label: string; value: string }[];
  plans: ProductPlan[];
  pricingNotes: string[];
  /** The three-step story shown in the brand panel. */
  flow: [string, string, string];
  problem: string;
  whatWeBuilt: ProductCard[];
  engineering: ProductCard[];
  /** Capabilities, integrations and platforms behind the product. */
  stack: string[];
  faqs: { question: string; answer: string }[];
  /** "Build something like this" pitch near the foot of the detail page. */
  ctaPitch: string;
  /** Brand colours of the product itself. Used only on the brand panel and as
   *  decorative accents, never as text on the site's own surfaces. */
  brand: { accent: string; accentSoft: string; surface: string };
  /** schema.org applicationCategory / applicationSubCategory. */
  appCategory: string;
  appSubCategory: string;
  /** ISO 3166 codes for schema.org areaServed. */
  areaServed: string[];
  inLanguage: string[];
  metaTitle: string;
  metaDescription: string;
};

const CURRENCY_SYMBOL: Record<Currency, string> = { AUD: "A$", GBP: "£", EUR: "€", BDT: "৳" };

/** Region a currency is sold in, for schema.org eligibleRegion. */
export const CURRENCY_REGION: Record<Currency, string> = { AUD: "AU", GBP: "GB", EUR: "IE", BDT: "BD" };

export function formatMoney({ amount, currency }: Money) {
  return `${CURRENCY_SYMBOL[currency]}${amount.toLocaleString("en-US")}`;
}

export const formatMoneyList = (prices: Money[]) => prices.map(formatMoney).join(" / ");

export const products: Product[] = [
  {
    slug: "laudline",
    name: "LaudLine",
    tagline: "AI receptionist for dental practices",
    summary:
      "Ava answers the calls a dental front desk misses (busy lines, lunch breaks, after hours) in the practice's own name. She books consultations straight into Cliniko and flags high-value implant and cosmetic enquiries.",
    answer:
      "LaudLine is an AI receptionist for private and mixed dental practices in Australia, the UK and Ireland, built and operated by Weblaud LLC. Its voice agent, Ava, answers the calls a front desk misses, books consultations into Cliniko, triages emergencies and flags implant and cosmetic leads. Plans start at A$549, £279 or €329 a month, with a 14-day pilot.",
    category: "Voice AI · Dental",
    status: "live",
    updatedAt: "2026-12-06",
    productUrl: "https://laudline.weblaud.com/",
    audience: "Private and mixed dental practices",
    markets: ["Australia", "United Kingdom", "Ireland"],
    fromPrice: "From A$549 / £279 / €329 a month",
    trial: "14-day pilot",
    atAGlance: [
      { label: "Product type", value: "AI phone receptionist (voice AI agent)" },
      { label: "Made by", value: "Weblaud LLC" },
      { label: "Built for", value: "Private and mixed dental practices" },
      { label: "Markets", value: "Australia, United Kingdom, Ireland" },
      { label: "Starting price", value: "A$549 / £279 / €329 a month, plus one-time onboarding" },
      { label: "Trial", value: "14-day pilot" },
      { label: "Integrations", value: "Cliniko (Dentally in early access), WhatsApp confirmations" },
      { label: "Data hosting", value: "Sydney, London or the EU" },
      { label: "Call recording", value: "Calls are transcribed, never recorded" },
      { label: "Status", value: "Live" },
    ],
    plans: [
      {
        name: "Dental Essentials",
        summary: "Lunch-break, after-hours and busy-line cover for one practice.",
        monthly: [
          { amount: 549, currency: "AUD" },
          { amount: 279, currency: "GBP" },
          { amount: 329, currency: "EUR" },
        ],
        oneTime: [
          { amount: 990, currency: "AUD" },
          { amount: 499, currency: "GBP" },
          { amount: 599, currency: "EUR" },
        ],
        includes: [
          "600 minutes a month",
          "Transcript and summary of every call",
          "ROI dashboard",
          "3 dashboard users",
        ],
      },
      {
        name: "Dental Pro",
        summary: "Up to three locations and priority support.",
        recommended: true,
        monthly: [
          { amount: 990, currency: "AUD" },
          { amount: 499, currency: "GBP" },
          { amount: 599, currency: "EUR" },
        ],
        oneTime: [
          { amount: 1490, currency: "AUD" },
          { amount: 749, currency: "GBP" },
          { amount: 899, currency: "EUR" },
        ],
        includes: [
          "Everything in Essentials",
          "1,500 minutes a month",
          "Up to 3 practice numbers",
          "8 dashboard users",
          "Priority support",
        ],
      },
    ],
    pricingNotes: [
      "Prices exclude GST or VAT.",
      "Extra minutes are A$0.39, £0.20 or €0.24 each.",
      "Paying annually gives 2 months free.",
      "The 14-day pilot needs a card and the onboarding fee is charged at sign-up. Cancel during the pilot and the monthly fee is never charged.",
    ],
    flow: [
      "A call goes unanswered at the front desk",
      "Ava picks up in the practice's name",
      "Consult booked in Cliniko, summary in the dashboard",
    ],
    problem:
      "A dental front desk can't answer every call. When the line is busy, the team is at lunch or the practice has closed for the day, callers reach voicemail. A patient asking about a $5,000 implant usually rings the next practice instead of leaving a message. Hiring another receptionist just to cover those gaps rarely pays for itself.",
    whatWeBuilt: [
      {
        title: "Answers in the practice's name",
        body: "Calls forward to Ava only when the desk doesn't pick up: busy, no answer, lunch or after hours. The practice keeps its existing number.",
      },
      {
        title: "Books straight into the diary",
        body: "Ava books consultations into Cliniko, with Dentally in early access, instead of taking a message for someone to return later.",
      },
      {
        title: "Flags high-value enquiries",
        body: "Implant and cosmetic enquiries are qualified and flagged with an estimated value, so the team knows which patients to call back first.",
      },
      {
        title: "Puts emergencies first",
        body: "Urgent calls are triaged and prioritised. Callers are directed to 000, 999 or 112 depending on the region.",
      },
      {
        title: "Transcript and summary for every call",
        body: "Each call appears in the practice dashboard with a transcript and a short summary as soon as the caller hangs up, next to a missed-call ROI view.",
      },
      {
        title: "The practice stays in control",
        body: "Staff set the greeting, tone, treatments and \"from\" fees. Ava never quotes a price she hasn't been given and never claims to be a person.",
      },
    ],
    engineering: [
      {
        title: "Real-time voice on live phone lines",
        body: "A low-latency conversational voice agent that answers forwarded calls, handles interruptions and stays on script. The same agent powers an in-browser demo where visitors can talk to Ava.",
      },
      {
        title: "Practice-management integration",
        body: "Ava checks availability and books directly into the practice's diary through Cliniko, so a call ends with a real appointment rather than a callback note.",
      },
      {
        title: "Data residency by region",
        body: "Practices are hosted in Sydney, London or the EU, which keeps patient data in the practice's own jurisdiction and supports GDPR obligations.",
      },
      {
        title: "Privacy by design",
        body: "Calls are transcribed, never recorded. Callers hear that before they say anything, and transcripts are deleted after a short retention period.",
      },
      {
        title: "Guardrails the practice can trust",
        body: "Answers come only from what the practice has configured. Ava is honest about being an AI assistant and follows fixed emergency rules for each region.",
      },
      {
        title: "Multi-region, self-serve SaaS",
        body: "Region-specific sites and pricing for Australia, the UK and Ireland, with self-serve signup, tiered plans, usage-based minutes and a practice dashboard.",
      },
    ],
    stack: [
      "Real-time voice AI",
      "LLM guardrails",
      "Cliniko API",
      "Dentally (early access)",
      "Call forwarding & telephony",
      "AWS: Sydney, London, EU",
      "WhatsApp confirmations",
      "Astro",
    ],
    faqs: [
      {
        question: "What is LaudLine?",
        answer:
          "LaudLine is an AI receptionist for dental practices in Australia, the UK and Ireland, built and operated by Weblaud LLC. Its voice agent, Ava, answers missed calls in the practice's name, books consultations into Cliniko, triages emergencies and flags implant and cosmetic leads.",
      },
      {
        question: "How much does LaudLine cost?",
        answer:
          "Dental Essentials costs A$549, £279 or €329 a month plus a one-time onboarding fee of A$990, £499 or €599. Dental Pro costs A$990, £499 or €599 a month plus A$1,490, £749 or €899 onboarding. Prices exclude GST or VAT, extra minutes are A$0.39, £0.20 or €0.24 each, and paying annually gives 2 months free. There is a 14-day pilot.",
      },
      {
        question: "Which dental practice software does LaudLine integrate with?",
        answer:
          "LaudLine books appointments directly into Cliniko. Dentally integration is in early access.",
      },
      {
        question: "Does LaudLine record patient phone calls?",
        answer:
          "No. LaudLine transcribes calls but never records them. Callers hear that the call is transcribed before they say anything, and transcripts are deleted after a short retention period.",
      },
      {
        question: "Does the practice keep its existing phone number?",
        answer:
          "Yes. The practice keeps its number and forwards calls to LaudLine only when the desk doesn't answer: on a busy line, after several rings, over lunch or after hours.",
      },
      {
        question: "How does LaudLine handle dental emergencies?",
        answer:
          "Ava triages urgent calls and puts them first. Callers with a medical emergency are directed to 000, 999 or 112, depending on the practice's country.",
      },
      {
        question: "Where is LaudLine patient data hosted?",
        answer:
          "Each practice is hosted in its own region: Sydney for Australia, London for the UK, or the EU for Ireland.",
      },
      {
        question: "Is LaudLine a Weblaud product?",
        answer:
          "Yes. LaudLine is built and operated by Weblaud LLC. We run the voice AI, the telephony, the practice-management integrations, the hosting and the support.",
      },
      {
        question: "Can Weblaud build a voice AI agent like this for my business?",
        answer:
          "Yes. The parts behind LaudLine (real-time voice, booking integrations, regional data hosting and strict guardrails) apply to any business that loses revenue to missed calls. Weblaud builds custom voice and chat agents connected to the systems a business already uses.",
      },
    ],
    ctaPitch:
      "Losing customers to missed calls, slow replies or manual booking? We build voice and chat AI agents connected to the systems your team already uses.",
    brand: { accent: "#34E8A6", accentSoft: "#087259", surface: "#05090C" },
    appCategory: "BusinessApplication",
    appSubCategory: "AI receptionist",
    areaServed: ["AU", "GB", "IE"],
    inLanguage: ["en-AU", "en-GB", "en-IE"],
    metaTitle: "LaudLine: AI Receptionist for Dental Practices | Weblaud",
    metaDescription:
      "LaudLine by Weblaud is an AI receptionist for dental practices in Australia, the UK and Ireland: it answers missed calls and books into Cliniko.",
  },
  {
    slug: "laudeai",
    name: "LaudeAI",
    tagline: "AI employees that work in Bangla",
    summary:
      "A team of AI employees that reply to customers, take orders, watch ads, handle email and keep the books in Bangla, Banglish or English. They work across Messenger, Instagram, Telegram, Gmail and more, and the owner approves anything sensitive from Telegram.",
    answer:
      "LaudeAI is a platform of AI employees for small businesses and online sellers in Bangladesh, built and operated by Weblaud LLC. The AI employees reply to customers in Bangla, Banglish or English on Messenger, Instagram and other channels, take orders, and ask the owner on Telegram before discounts or refunds. Plans start at ৳1,999 a month, with a 7-day free trial.",
    category: "Agentic AI · Small business",
    status: "live",
    updatedAt: "2026-12-06",
    productUrl: "https://laudeai.weblaud.com/",
    audience: "Small businesses and online sellers",
    markets: ["Bangladesh"],
    fromPrice: "From ৳1,999 a month",
    trial: "7-day free trial, no card required",
    atAGlance: [
      { label: "Product type", value: "AI employees (multi-agent AI for support, sales and back office)" },
      { label: "Made by", value: "Weblaud LLC" },
      { label: "Built for", value: "Small businesses and online sellers, including Facebook shops" },
      { label: "Market", value: "Bangladesh" },
      { label: "Languages", value: "Bangla, Banglish and English" },
      {
        label: "Channels",
        value: "Messenger, Instagram, Facebook comments, Telegram, Gmail, Outlook, Google Calendar, Google Sheets, WhatsApp links",
      },
      { label: "Starting price", value: "৳1,999 a month" },
      { label: "Trial", value: "7 days free, no card required" },
      { label: "Payment methods", value: "bKash, Nagad, Rocket, bank transfer" },
      { label: "Status", value: "Live" },
    ],
    plans: [
      {
        name: "Starter",
        summary: "One AI employee for a small shop.",
        monthly: [{ amount: 1999, currency: "BDT" }],
        includes: [
          "1 AI employee",
          "1,500 messages a month",
          "Control and approvals on Telegram",
          "Bangla, Banglish and English",
        ],
      },
      {
        name: "Business",
        summary: "A small team covering support, sales and more.",
        recommended: true,
        monthly: [{ amount: 3499, currency: "BDT" }],
        includes: [
          "3 AI employees",
          "3,000 messages a month",
          "Control and approvals on Telegram",
          "Bangla, Banglish and English",
        ],
      },
      {
        name: "Pro",
        summary: "A full AI team for a growing business.",
        monthly: [{ amount: 6999, currency: "BDT" }],
        includes: [
          "8 AI employees",
          "8,000 messages a month",
          "Control and approvals on Telegram",
          "Bangla, Banglish and English",
        ],
      },
    ],
    pricingNotes: [
      "Prices are in Bangladeshi taka (BDT), per month.",
      "Pay by bKash, Nagad, Rocket or bank transfer.",
      "The 7-day free trial needs no card. After the trial, the AI employees pause until a plan is chosen, and nothing is deleted.",
    ],
    flow: [
      "A customer messages the shop on Messenger",
      "An AI employee replies in Bangla and takes the order",
      "The owner confirms with one tap on Telegram",
    ],
    problem:
      "Most online shops in Bangladesh sell through Facebook Messenger. Orders, price questions and delivery queries arrive at every hour, and a part-time hire to answer them costs ৳15,000 or more a month. Foreign AI tools don't handle Bangla well, don't understand cash on delivery and are priced in dollars.",
    whatWeBuilt: [
      {
        title: "Nine specialised AI employees",
        body: "Each one has a single job: shop support, sales and leads, ad management, bookkeeping, B2B email outreach and more. Owners hire only the roles they need.",
      },
      {
        title: "Speaks the customer's language",
        body: "Replies naturally in Bangla, Banglish or English, matching the way each customer writes.",
      },
      {
        title: "Takes real orders",
        body: "Collects name, phone, address and product, then asks the owner to confirm. Prices and delivery charges come only from the owner's product list.",
      },
      {
        title: "The owner stays in charge",
        body: "Discounts, refunds and ad-budget changes wait for the owner's approval on Telegram, and the owner can take over any chat.",
      },
      {
        title: "Works where customers already are",
        body: "Messenger, Instagram, Facebook comments, Telegram, Gmail, Outlook, Google Calendar, Google Sheets, Meta Ads and WhatsApp links.",
      },
      {
        title: "Priced and paid locally",
        body: "Plans are priced in taka and paid by bKash, Nagad, Rocket or bank transfer. Setup takes about five minutes per employee.",
      },
    ],
    engineering: [
      {
        title: "Multi-agent architecture",
        body: "Role-specific agents, each with its own tools, permissions and limits, run side by side for every business on the platform.",
      },
      {
        title: "Bangla-first language handling",
        body: "Conversations move between Bangla script, romanised Banglish and English, often within one chat. The agents are built and tested for that mix.",
      },
      {
        title: "Human-in-the-loop approvals",
        body: "Sensitive actions pause for the owner's approval through a Telegram bot, and every message and action is kept in a full log.",
      },
      {
        title: "Grounded answers",
        body: "Prices, stock and delivery charges are answered only from the owner's own catalogue, so the agents never invent an offer.",
      },
      {
        title: "Deep platform integrations",
        body: "Meta (Messenger, Instagram, comments and Ads), Google Workspace, Microsoft Outlook and Telegram are connected through their official APIs.",
      },
      {
        title: "Local billing and onboarding",
        body: "Message-based plan limits, mobile-wallet payments and a short guided setup make the product practical for small sellers.",
      },
    ],
    stack: [
      "Multi-agent LLM system",
      "Meta Graph API",
      "Telegram Bot API",
      "Google Workspace APIs",
      "Microsoft Outlook",
      "bKash · Nagad · Rocket",
      "Next.js",
    ],
    faqs: [
      {
        question: "What is LaudeAI?",
        answer:
          "LaudeAI is a platform of AI employees for small businesses in Bangladesh, built and operated by Weblaud LLC. The AI employees handle customer replies, orders, ads, email and bookkeeping in Bangla, Banglish or English, and the owner approves anything sensitive on Telegram.",
      },
      {
        question: "How much does LaudeAI cost?",
        answer:
          "LaudeAI Starter costs ৳1,999 a month for 1 AI employee and 1,500 messages. Business costs ৳3,499 a month for 3 AI employees and 3,000 messages. Pro costs ৳6,999 a month for 8 AI employees and 8,000 messages. There is a 7-day free trial with no card required.",
      },
      {
        question: "Can LaudeAI reply to customers in Bangla?",
        answer:
          "Yes. LaudeAI replies in Bangla, Banglish (Bangla written in English letters) or English, matching the way each customer writes.",
      },
      {
        question: "Can LaudeAI take orders on Facebook Messenger?",
        answer:
          "Yes. A LaudeAI employee collects the customer's name, phone number, address and product on Messenger, then asks the owner to confirm the order. Prices and delivery charges come only from the owner's product list.",
      },
      {
        question: "Which platforms does LaudeAI work with?",
        answer:
          "LaudeAI works with Facebook Messenger, Instagram, Facebook comments, Telegram, Gmail, Outlook, Google Calendar, Google Sheets, Meta Ads and WhatsApp links.",
      },
      {
        question: "Will LaudeAI give discounts or refunds without asking?",
        answer:
          "No. Discounts, refunds and ad-budget changes wait for the owner's approval on Telegram, and the owner can take over any conversation at any time.",
      },
      {
        question: "How do I pay for LaudeAI?",
        answer: "LaudeAI plans are priced in taka and paid by bKash, Nagad, Rocket or bank transfer.",
      },
      {
        question: "Is LaudeAI a Weblaud product?",
        answer:
          "Yes. LaudeAI is built and operated by Weblaud LLC. We run the AI agents, the platform integrations, billing and support.",
      },
      {
        question: "Can Weblaud build AI agents like this for my business?",
        answer:
          "Yes. The same approach (role-specific agents, approval steps, answers grounded in your own data, and integrations with the channels your customers use) works for support, sales and back-office work in any market or language.",
      },
    ],
    ctaPitch:
      "Want AI agents that handle support, sales or back-office work in your customers' language, with you approving what matters? We'll design and build them around your workflow.",
    brand: { accent: "#8B5CF6", accentSoft: "#F472B6", surface: "#07051A" },
    appCategory: "BusinessApplication",
    appSubCategory: "AI customer service and sales agents",
    areaServed: ["BD"],
    inLanguage: ["bn", "en"],
    metaTitle: "LaudeAI: AI Employees That Work in Bangla | Weblaud",
    metaDescription:
      "LaudeAI, by Weblaud, gives Bangladeshi shops AI employees that reply in Bangla, take Messenger orders and handle ads, email and books. From ৳1,999 a month.",
  },
];

/** Questions for the /products index (and its FAQPage schema). */
export const PRODUCTS_INDEX_FAQS = [
  {
    question: "What products has Weblaud built?",
    answer: `Weblaud LLC builds and operates ${products.length} live AI products: ${products
      .map((p) => `${p.name} (${p.tagline}, sold in ${p.markets.join(", ")})`)
      .join(" and ")}.`,
  },
  {
    question: "Does Weblaud build AI products for other companies?",
    answer:
      "Yes. Weblaud LLC is a software development company. The team that builds LaudLine and LaudeAI also builds custom AI agents, voice assistants, SaaS products and operations software for clients.",
  },
  {
    question: "Why does a software agency run its own products?",
    answer:
      "Running live products keeps Weblaud accountable for what matters after launch: uptime, integrations, billing, support and the cost of AI at scale. Clients get a team that has already solved those problems in production.",
  },
  {
    question: "Who owns the code when Weblaud builds a product for me?",
    answer:
      "You do. Weblaud clients own 100% of the source code, database schema and infrastructure configuration at completion, with no lock-in.",
  },
];

export const PRODUCTS_UPDATED_AT = products.map((p) => p.updatedAt).sort().at(-1)!;

export function getProduct(slug: string | undefined): Product | undefined {
  return products.find((product) => product.slug === slug);
}

/** Outbound link to the product site, tagged so the product's analytics can
 *  attribute visits that came from weblaud.com. */
export function productOutboundUrl(product: Product, placement: string) {
  const url = new URL(product.productUrl);
  url.searchParams.set("utm_source", "weblaud.com");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", "products");
  url.searchParams.set("utm_content", placement);
  return url.toString();
}

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  live: "Live",
  beta: "Beta",
  "coming-soon": "Coming soon",
};

/** "6 December 2026" — fixed locale and UTC so server and client agree. */
export function formatProductDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
