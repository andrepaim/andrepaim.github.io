# andrepaim.github.io

Andre Paim Lemos's home page: a picture, a short about text and links to his projects. It is a static site in `site/`: one page (`index.html`), one style sheet (`style.css`), a `404.html` and the images and fonts it uses. It has no JavaScript and no build step, and it loads nothing from other sites. `.github/workflows/pages.yml` publishes `site/` as it is with GitHub Pages at <https://andrepaim.github.io/>; `tools/` is not published. File paths below are inside `site/` unless they start with `tools/`.

## Preview

```bash
python3 -m http.server 8138 --bind 127.0.0.1 --directory site
```

Then open <http://127.0.0.1:8138/>. The pages use root paths (`/style.css`), so open them through a server, not as files.

## Edit

- **About text:** in `index.html`, between `<!-- ABOUT TEXT` and `<!-- END ABOUT TEXT -->`. The line under the name (`<p class="descriptor">`) and the share tags in `<head>` (`og:description`, `twitter:description`) use its first idea; change them together.
- **Add a project:** copy one `<li class="project">` block in `index.html` and change its icon, name, platform line, tagline, sentence and links. Put the icon in `images/projects/` (an SVG, or a PNG of at least 96 × 96 pixels) and keep `alt=""` on it, since the name sits next to it. An icon with no plate of its own, like DistillPod's drop, can look smaller than the tiles; compare them in the screenshots.
- **Picture:** `images/avatar-460.jpg` is the original. After replacing it, run `node tools/images.mjs` to remake `images/avatar-160.jpg`, `images/avatar-320.jpg`, `favicon-32.png`, `apple-touch-icon.png` and the share image `og.png` (drawn from `tools/og.html`).

## Check

```bash
node tools/check.mjs
```

It serves the folder on port 8141 and opens it in Chromium at 360, 390, 768, 1024 and 1440 px, in light and dark. It fails on console or page errors, requests to anything but the local server, horizontal scrolling, images or local links that do not load, external URLs outside its list, and text contrast under 4.5:1. It writes full-page screenshots to `.review/` (not committed). The tools use the Playwright installed in `~/src/contextual-dictionary/node_modules/playwright`; set `PLAYWRIGHT_DIR` to use another copy.

## Fonts

`fonts/` holds Newsreader (the name and the taglines) and Inter (everything else), the same files as the Contextual Dictionary site. Both are under the SIL Open Font License 1.1: `fonts/OFL-Newsreader.txt` and `fonts/OFL-Inter.txt`.
