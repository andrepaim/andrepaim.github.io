// Remakes the derived images from images/avatar-460.jpg (the original picture, never re-encoded):
//   images/avatar-160.jpg, images/avatar-320.jpg  the picture for 1x and 2x screens
//   favicon-32.png                                 round, for the browser tab
//   apple-touch-icon.png                           180 x 180, square (the system rounds it)
//   og.png                                         1200 x 630 share image, a screenshot of tools/og.html
// Run: node tools/images.mjs
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadPlaywright, root, serve } from "./lib.mjs";

const port = 8143;
const server = await serve(port);
const { chromium } = loadPlaywright();
const browser = await chromium.launch();

try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/tools/og.html`);
  await page.evaluate(() => document.fonts.ready);

  const outputs = await page.evaluate(async () => {
    const img = new Image();
    img.src = "/images/avatar-460.jpg";
    await img.decode();
    // Downscale in halving steps at most, for a sharper result than one large step.
    const draw = (size, { round = false, type = "image/jpeg", quality = 0.88 } = {}) => {
      let source = img, w = img.naturalWidth;
      while (w / 2 > size) {
        const c = new OffscreenCanvas(Math.round(w / 2), Math.round(w / 2));
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(source, 0, 0, c.width, c.height);
        source = c; w = c.width;
      }
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const x = c.getContext("2d");
      x.imageSmoothingQuality = "high";
      if (round) { x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.clip(); }
      x.drawImage(source, 0, 0, size, size);
      return c.toDataURL(type, quality);
    };
    return {
      "images/avatar-160.jpg": draw(160),
      "images/avatar-320.jpg": draw(320),
      "favicon-32.png": draw(32, { round: true, type: "image/png" }),
      "apple-touch-icon.png": draw(180, { type: "image/png" }),
    };
  });
  for (const [name, url] of Object.entries(outputs)) {
    await writeFile(join(root, name), Buffer.from(url.split(",")[1], "base64"));
    console.log("wrote", name);
  }

  await page.setViewportSize({ width: 1200, height: 630 });
  await page.screenshot({ path: join(root, "og.png") });
  console.log("wrote og.png");
} finally {
  await browser.close();
  server.close();
}
