// Checks the site in Chromium and takes the review screenshots into .review/.
//   no console or page errors; no request to anything but the local server;
//   no horizontal overflow at 360, 390, 768, 1024 and 1440 px, light and dark;
//   every image loads; every local link resolves; every external URL is one of `allowed`;
//   text contrast at least 4.5:1 against the page in both themes.
// Run: node tools/check.mjs   (exits 1 on any failure)
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { loadPlaywright, repo, root, serve } from "./lib.mjs";

const port = 8141;
const origin = `http://127.0.0.1:${port}`;
const allowed = new Set([
  // The site's own published address (canonical and share tags).
  "https://andrepaim.github.io/", "https://andrepaim.github.io/og.png",
  "https://github.com/andrepaim", "https://www.linkedin.com/in/andrepaimlemos/", "https://huggingface.co/andrepaim",
  "https://andrepaim.github.io/distillpod/", "https://github.com/andrepaim/distillpod/releases", "https://github.com/andrepaim/distillpod",
  "https://github.com/andrepaim/saldo/releases", "https://github.com/andrepaim/saldo",
  "https://github.com/andrepaim/libretto/releases", "https://github.com/andrepaim/libretto",
  "https://github.com/andrepaim/pdfpal/releases", "https://github.com/andrepaim/pdfpal",
  "https://andrepaim.github.io/contextual-dictionary/",
  "https://chromewebstore.google.com/detail/contextual-dictionary/jdjkhefpmejijkjdknchpnghijibnali",
  "https://github.com/andrepaim/contextual-dictionary",
  "https://galo-stars.web.app/", "https://github.com/andrepaim/galo-stars/releases", "https://github.com/andrepaim/galo-stars",
  "https://github.com/andrepaim/sense-model", "https://huggingface.co/andrepaim/Ettin-150m-WSD-wiktionary",
  "https://huggingface.co/datasets/andrepaim/wiktionary-wsd",
  "https://github.com/andrepaim/deskflip", "https://github.com/andrepaim/dotfiles",
  "https://github.com/andrepaim/andrepaim.github.io",
]);
const widths = [360, 390, 768, 1024, 1440];
const shots = new Set(["1440", "390"]);
const failures = [];
const fail = (msg) => { failures.push(msg); console.log("FAIL", msg); };

const server = await serve(port);
const { chromium } = loadPlaywright();
const browser = await chromium.launch();
await mkdir(join(repo, ".review"), { recursive: true });

try {
  for (const path of ["/", "/no-such-page"]) {
    const name = path === "/" ? "index" : "404";
    for (const scheme of ["light", "dark"]) {
      for (const width of widths) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2 });
        const page = await context.newPage();
        const where = `${name} ${scheme} ${width}px`;
        page.on("console", (m) => {
          // The 404 page's own document answers 404 on purpose; its assets are checked by the response handler.
          if (name === "404" && m.text().includes("status of 404")) return;
          if (m.type() === "error" || m.type() === "warning") fail(`${where}: console ${m.type()}: ${m.text()}`); });
        page.on("pageerror", (e) => fail(`${where}: page error: ${e.message}`));
        page.on("request", (r) => { if (!r.url().startsWith(origin + "/")) fail(`${where}: request to ${r.url()}`); });
        page.on("requestfailed", (r) => fail(`${where}: request failed: ${r.url()}`));
        page.on("response", (r) => { if (r.status() >= 400 && !(name === "404" && r.url() === origin + path)) fail(`${where}: ${r.status()} ${r.url()}`); });
        await page.goto(origin + path, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);

        const report = await page.evaluate(() => {
          const out = { overflow: [], images: [], contrast: [], urls: [], fonts: [] };
          const doc = document.documentElement;
          if (doc.scrollWidth > doc.clientWidth) out.overflow.push(`page ${doc.scrollWidth} > ${doc.clientWidth}`);
          for (const el of document.body.querySelectorAll("*")) {
            const r = el.getBoundingClientRect();
            if (r.width && r.right > doc.clientWidth + 0.5 && !el.closest(".hidden")) out.overflow.push(`${el.tagName}.${el.className} right ${r.right}`);
          }
          for (const img of document.images) {
            if (!img.complete || !img.naturalWidth) out.images.push(img.currentSrc || img.src);
            else out.urls.push(img.currentSrc);
          }
          for (const el of document.querySelectorAll("[href], [src], [content^='http']")) {
            out.urls.push(el.href ?? el.src ?? el.getAttribute("content"));
          }
          for (const el of document.querySelectorAll("[srcset]")) for (const part of el.srcset.split(",")) out.urls.push(new URL(part.trim().split(/\s+/)[0], location.href).href);
          const rgb = (s) => s.match(/[\d.]+/g).slice(0, 4).map(Number);
          const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
          const bg = rgb(getComputedStyle(document.body).backgroundColor);
          for (const el of document.body.querySelectorAll("*")) {
            if (el.closest(".hidden")) continue;
            if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            const c = rgb(getComputedStyle(el).color);
            const a = c[3] ?? 1;
            const mixed = c.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
            const [hi, lo] = [lum(mixed), lum(bg)].sort((x, y) => y - x);
            const ratio = (hi + 0.05) / (lo + 0.05);
            if (ratio < 4.5) out.contrast.push(`${el.tagName} "${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}`);
            out.minContrast = Math.min(out.minContrast ?? 99, ratio);
          }
          for (const f of document.fonts) if (f.status !== "loaded" && f.status !== "unloaded") out.fonts.push(`${f.family} ${f.status}`);
          out.fontsUsed = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
          return out;
        });
        for (const o of report.overflow) fail(`${where}: overflow ${o}`);
        for (const i of report.images) fail(`${where}: image did not load ${i}`);
        for (const c of report.contrast) fail(`${where}: contrast ${c}`);
        for (const f of report.fonts) fail(`${where}: font ${f}`);
        if (width === 1440) console.log(`${where}: min text contrast ${report.minContrast.toFixed(2)}, fonts loaded: ${report.fontsUsed.join(", ")}`);

        if (width === 1440 && scheme === "light") {
          for (const url of new Set(report.urls.filter(Boolean))) {
            if (url.startsWith(origin)) {
              const res = await fetch(url);
              if (res.status !== 200) fail(`${name}: local link ${url} -> ${res.status}`);
            } else if (/^https?:/.test(url) && !allowed.has(url)) fail(`${name}: unexpected external URL ${url}`);
          }
        }
        if (shots.has(String(width))) {
          await page.screenshot({ path: join(repo, ".review", `${name}-${width}-${scheme}.png`), fullPage: true });
        }
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failures.length ? `${failures.length} failure(s)` : "all checks passed");
process.exit(failures.length ? 1 : 0);
