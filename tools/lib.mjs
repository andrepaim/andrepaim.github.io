// Shared by the tools: a small static server for the site folder and the Playwright to drive Chromium with.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// The repository, and the folder that is published (site/).
export const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const root = join(repo, "site");

// Playwright is not a dependency of this site: use an installed copy (with Chromium).
// PLAYWRIGHT_DIR overrides the default location.
export function loadPlaywright() {
  const dir = process.env.PLAYWRIGHT_DIR ?? join(homedir(), "src/contextual-dictionary/node_modules/playwright");
  return createRequire(import.meta.url)(dir);
}

const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8", ".mjs": "text/javascript",
};

// Serves the folder like GitHub Pages does: index.html for directories, 404.html with status 404 otherwise.
export function serve(port) {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    // tools/ is not published: serve it from the repository so tools/og.html can be drawn.
    let file = path.startsWith("/tools/") ? join(repo, path) : join(root, path);
    try {
      if ((await stat(file)).isDirectory()) file = join(file, "index.html");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": types[".html"] });
      res.end(await readFile(join(root, "404.html")).catch(() => "Not found"));
    }
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok(server)));
}
