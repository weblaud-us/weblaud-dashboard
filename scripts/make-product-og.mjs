// Renders the 1200x630 share images in public/og/products/ for the /products
// pages, using any local Chrome/Chromium in headless mode.
//
//   node scripts/make-product-og.mjs "<path to chrome>"
//
// When you add a product to app/data/products.ts, add its entry below too
// (name, tagline and brand colours must match the catalog), then re-run.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [chrome] = process.argv.slice(2);
if (!chrome) {
  console.error('Usage: node scripts/make-product-og.mjs "<path to chrome>"');
  process.exit(1);
}
const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scratch = mkdtempSync(path.join(tmpdir(), "product-og-"));
const font = (w) =>
  pathToFileURL(path.join(siteRoot, `node_modules/@fontsource/barlow/files/barlow-latin-${w}-normal.woff2`)).href;
const logo = pathToFileURL(path.join(siteRoot, "public/weblaud-logo.svg")).href;
const outDir = path.join(siteRoot, "public/og/products");
mkdirSync(outDir, { recursive: true });

const products = [
  {
    slug: "laudline",
    name: "LaudLine",
    tagline: "AI receptionist for dental practices",
    meta: "Australia · United Kingdom · Ireland",
    points: ["Answers missed calls in the practice's name", "Books consultations into Cliniko", "Flags implant & cosmetic leads"],
    accent: "#34E8A6",
    soft: "#087259",
    surface: "#05090C",
  },
  {
    slug: "laudeai",
    name: "LaudeAI",
    tagline: "AI employees that work in Bangla",
    meta: "Bangladesh · Bangla, Banglish & English",
    points: ["Replies to customers on Messenger & Instagram", "Takes orders, owner approves on Telegram", "Ads, email and bookkeeping"],
    accent: "#8B5CF6",
    soft: "#F472B6",
    surface: "#07051A",
  },
];

const css = `
@font-face{font-family:Barlow;font-weight:400;src:url(${font(400)})}
@font-face{font-family:Barlow;font-weight:600;src:url(${font(600)})}
@font-face{font-family:Barlow;font-weight:700;src:url(${font(700)})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden}
body{font-family:Barlow,sans-serif;color:#fff;position:relative}
.glow{position:absolute;border-radius:50%;filter:blur(120px)}
.wrap{position:relative;height:100%;padding:64px 72px;display:flex;flex-direction:column}
.top{display:flex;justify-content:space-between;align-items:center}
.logo{height:40px}
.pill{font-size:18px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;padding:10px 18px;border-radius:999px;border:1.5px solid}
.name{font-size:120px;font-weight:700;letter-spacing:-.02em;line-height:1;margin-top:58px}
.tag{font-size:42px;font-weight:600;color:rgba(255,255,255,.88);margin-top:14px}
.meta{font-size:22px;color:rgba(255,255,255,.55);margin-top:14px;letter-spacing:.02em}
.points{display:flex;gap:14px;margin-top:auto}
.pt{flex:1;font-size:20px;line-height:1.3;padding:16px 18px;border-radius:16px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:rgba(255,255,255,.85)}
`;

function productHtml(p) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}
body{background:${p.surface}}
</style></head><body>
<div class="glow" style="width:620px;height:620px;right:-160px;top:-240px;background:${p.accent}55"></div>
<div class="glow" style="width:520px;height:520px;left:-180px;bottom:-280px;background:${p.soft}44"></div>
<div class="wrap">
  <div class="top"><img class="logo" src="${logo}"><span class="pill" style="color:${p.accent};border-color:${p.accent}88">Built &amp; run by Weblaud</span></div>
  <div class="name">${p.name}<span style="color:${p.accent}">.</span></div>
  <div class="tag">${p.tagline}</div>
  <div class="meta">${p.meta}</div>
  <div class="points">${p.points.map((t) => `<div class="pt">${t}</div>`).join("")}</div>
</div></body></html>`;
}

function indexHtml() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}
body{background:#000}
.cards{display:flex;gap:22px;margin-top:auto}
.card{flex:1;border-radius:22px;padding:26px 28px;border:1px solid rgba(255,255,255,.12);position:relative;overflow:hidden}
.cn{font-size:46px;font-weight:700}
.ct{font-size:22px;color:rgba(255,255,255,.75);margin-top:6px}
h1{font-size:72px;font-weight:700;line-height:1.05;letter-spacing:-.01em;margin-top:44px}
</style></head><body>
<div class="glow" style="width:700px;height:700px;right:-200px;top:-300px;background:#0a84ff40"></div>
<div class="wrap">
  <div class="top"><img class="logo" src="${logo}"><span class="pill" style="color:#0a84ff;border-color:#0a84ff88">Our products</span></div>
  <h1>AI products we build<br><span style="color:#0a84ff">and run ourselves.</span></h1>
  <div class="cards">${products
    .map(
      (p) => `<div class="card" style="background:${p.surface}"><div class="glow" style="width:300px;height:300px;right:-100px;top:-140px;background:${p.accent}55"></div>
      <div style="position:relative"><div class="cn">${p.name}<span style="color:${p.accent}">.</span></div><div class="ct">${p.tagline}</div></div></div>`,
    )
    .join("")}</div>
</div></body></html>`;
}

const pages = [...products.map((p) => [p.slug, productHtml(p)]), ["index", indexHtml()]];
for (const [slug, html] of pages) {
  const htmlPath = path.join(scratch, `og-${slug}.html`);
  writeFileSync(htmlPath, html);
  execFileSync(chrome, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--allow-file-access-from-files",
    "--force-device-scale-factor=1",
    "--virtual-time-budget=3000",
    "--window-size=1200,630",
    `--screenshot=${path.join(outDir, `${slug}.png`)}`,
    pathToFileURL(htmlPath).href,
  ]);
  console.log("wrote", slug);
}
