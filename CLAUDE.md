# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

The home of the MakerLens family at `https://makerlens.kokoroou.com/`: a landing page plus the build and deploy of the tools onto **one Cloudflare Worker**, `makerlens-site` (one hostname routes to one Worker, so the tools cannot deploy themselves to subpaths). The old address `makerlens.kokoroou.workers.dev` belongs to the Worker `makerlens`, which only redirects to the new home.

```
site/                 → /         landing page (index.html), privacy.html, terms.html, copyright.html and legal.html (one of each for both tools), support.html (tips),
                                  privacy/vi/, terms/vi/, copyright/vi/, legal/vi/, support/vi/ (Vietnamese copies of those five pages at a /vi suffix, same anchors, hreflang both ways),
                                  img/support-qr-vn.png (the owner's bank-transfer QR code, shown on both Support pages),
                                  guides/ (hub) and guides/<tool>/<topic>/ (one how-to page each, see "Guides" below),
                                  404.html, robots.txt, sitemap.xml (the only one: lists /assets/ and /events/ too), llms.txt, _headers, _redirects,
                                  css/landing.css (shared by every page of site/), js/theme-init.js (theme toggle), js/landing.js (details start closed on phones),
                                  favicon.ico/.svg + apple-touch-icon.png (the only favicon for the whole hostname), og-image.png,
                                  <32 hex>.txt (IndexNow key: public by design, content = its name; one file only)
tools/assets (CI)     → /assets/  Kokoroou/rpgmaker-assets-viewer, via its scripts/assemble-site.sh
tools/events (CI)     → /events/  Kokoroou/rpgmaker-events-viewer (formerly lore-insight), same
scripts/build.sh      assembles _site/ (ASSETS_SRC / EVENTS_SRC override the tool paths)
scripts/check-site.mjs checks _site/: tools in place, landing CSP/hosts, local links, JSON-LD, one <h1> and the title format per page,
                      the guides' URL format, canonical, JSON-LD links, sitemap and hub entries,
                      Privacy/Legal anchors, the _redirects rule, sitemap URLs exist, root favicon, and every og:image/twitter:image/JSON-LD image on this host exists
scripts/indexnow.mjs   pings IndexNow (Bing, Yandex, Naver; not Google) with the sitemap's URLs after deploy
scripts/og-images.mjs  redraws og-image.png (landing + each tool) and the icons with Playwright; output is committed
src/worker.js         Worker "makerlens-site": runs only when no static file matches: a//b → 301 a/b, dir/ → dir/index.html, dir → 301 dir/, else 404.html
src/redirect.js       Worker "makerlens" (wrangler.redirect.jsonc), owner of the old makerlens.kokoroou.workers.dev: 301 to the same path + query on
                      https://makerlens.kokoroou.com (bookmarks and game links keep working); another host goes to makerlens-site (SITE service binding)
tests/worker.test.mjs src/worker.js against a fake ASSETS binding (npm test), incl. no open redirect
tests/redirect.test.mjs src/redirect.js: old URLs → same path on the new home, no open redirect
tests/indexnow.test.mjs the key file and the IndexNow request body (no network)
tests/site.test.mjs    site/ sources: Privacy/Legal anchors, the _redirects rule, sitemap, title format
wrangler.jsonc        Worker "makerlens-site" (assets directory ./_site, so _site/_redirects and _headers apply); html_handling "none" keeps .html URLs (faq.html) as on the old GitHub Pages site.
                      workers_dev off; the custom domain makerlens.kokoroou.com is attached in the Cloudflare dashboard (not in this file). Keep run_worker_first off:
                      static files are then free and do not count against the Workers request limit (the reason the redirect lives in its own Worker)
```

## Commands

```bash
npm ci
ASSETS_SRC=../rpgmaker-assets-viewer EVENTS_SRC=../rpgmaker-events-viewer npm run build
npm run check
npm test      # src/worker.js, scripts/indexnow.mjs
npm run dev   # wrangler dev on http://localhost:8787/
```

## CI/CD

- `.github/workflows/ci.yml` — agent-toolkit quality gate; builds from the tools' `main` and runs `npm run check` and `npm test` (+ Gitleaks, Semgrep).
- `.github/workflows/deploy.yml` — on push to `main`, `repository_dispatch: tool-updated` (sent by each tool repo's `notify-makerlens.yml`) or by hand with optional tool refs: job `build` (no secrets) runs both tool repos' own checks, `npm test`, builds, checks and uploads `_site` as an artifact; job `deploy` (the only one with secrets, checks out this repo alone, `npm ci --ignore-scripts`, so no tool code ever runs next to the Cloudflare token) downloads it and runs `wrangler deploy` (makerlens-site), `wrangler deploy -c wrangler.redirect.jsonc` (the redirect), then `node scripts/indexnow.mjs` (continue-on-error: a failed ping never fails the deploy, so a new page reaches Bing as soon as it is in `site/sitemap.xml`). Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- `wrangler` is pinned exactly in `package.json` (4.153.0+: earlier versions pull a vulnerable undici) (Dependabot updates it with a cooldown).

## Rules

- **Static and client-side only.** Same legal position as the tools (see rpgmaker-assets-viewer `LEGAL.md`): the Worker never receives game files; do not add upload or storage endpoints. `src/worker.js` only maps paths to static files; build every URL and `Location` as origin + a path with one leading `/` (never `new URL(requestPath, base)`: `//host/…` there is an open redirect).
- **No third-party hosts.** Landing CSP is `'self'` plus the GoatCounter pixel; no inline `<script>` or `style=""` (checked by `scripts/check-site.mjs`). The landing, Privacy and Legal pages reuse `/assets/css/tokens.css`, `/assets/js/site.js` and `/assets/js/analytics.js`, so analytics stays exactly what `/privacy.html` describes.
- **Landing look.** `site/css/landing.css` (landing, Privacy, Legal, Guides, 404) is a "field guide" skin on Assets' tokens: serif body, mono labels, 2px ink borders with a hard shadow, green as the only action colour, pixel-art and SVG illustrations (no images). It defines only what tokens.css lacks (pixel colours, the dark `night` band, the shadow), each with the three theme copies. Motion is CSS only and off under `prefers-reduced-motion`: a hero entrance, a slow lens drift (`scan`), and scroll-driven reveals part by part (label, title, text, illustration, cards: each on its own `animation-timeline: view()` inside `@supports`, so unsupported browsers just show the content), plus the header's shadow once the page scrolls (`scroll(root)`); add no JS or inline style for it. The header (`.top`) is 56px in all (its 2px ink rule included), one row on phones too (mark only; Assets, Events and Support, plus Privacy or Legal on its own page, which takes Support's place under 375px; every page's nav ends with Support) and `position: sticky`; `css/family-chrome.css` in both tools mirrors it, and the tools' app header (`#header` in their `css/lens.css`) matches it: same height and rule, the lens mark in ink at 24px with no box, the 20px serif wordmark, and on phones (<= 640px) the mark only, plus the tool's name chip. On desktop (> 1000px) each landing section fits one window under the header at 1280×800: `.split` sections place text left and the illustration right through grid areas (`display: contents` on the wrappers); re-measure section heights after changing their content. Rules checked by hand before shipping: one `<h1>` per page, text >= 12px (body >= 16px) and >= 4.5:1, touch targets >= 44px with 8px between them on phones, `:focus-visible`, `prefers-reduced-motion`, the home page <= 5500px tall at 390px (illustrations have a compact phone form: `.only-d` / `.only-m`; optional blocks are `<details class="more" data-m="closed">`, closed on phones by `js/landing.js`).
- **Theme.** `js/theme-init.js` uses the key `theme` (`light`/`dark`, removed when the choice equals the system theme), exactly as MakerLens Assets, so the choice is shared across the family. The toggle is a button with `aria-pressed` (pressed = dark) and a constant label; `<meta name="theme-color">` follows the shown theme.
- **One Privacy, one Terms, one Copyright, one Legal**, each with a Vietnamese copy at the same path plus the suffix `/vi/` (`/privacy.html` → `/privacy/vi/`, file `site/privacy/vi/index.html`; always a `/vi` suffix, never a `/vi/` prefix). Same anchors; `<html lang>`, a self canonical and the `hreflang` links both ways; the languages are offered only in the footer (`.foot-lang`, current one `aria-current`), never as a banner at the top (the tools serve many countries; `scripts/check-site.mjs` and `tests/site.test.mjs` check all of this). Every page footer links Privacy, Terms and Copyright, and so do the tools' FAQ footers and start screens. Contact is `contact+makerlens@kokoroou.com`, receive only (every page says so); two-way contact goes to GitHub Issues of this repo. Copyright notices are reviewed within 72 hours. `/privacy.html` is the only privacy page (anchors `#files #analytics #feedback #hosting` are linked from both tools: keep them); `/legal.html` summarises LEGAL.md of Assets and points to the full texts. `site/_redirects` sends `/assets/privacy.html` to `/privacy.html` (301; verified with `wrangler dev` together with `html_handling: "none"`; the browser keeps the `#fragment`). Change Privacy only when a principle changes (see Assets' CLAUDE.md), and bump the "Effective" date then (English and `…/vi/` together); add new pages to `sitemap.xml`. Legal wording comes from the tools' LEGAL.md/README/LICENSE and the owner's templates for privacy, terms and copyright: do not add commitments they do not make, and change the English and Vietnamese pages together.
- **Shared origin.** All tools share one origin and so one `localStorage`: keep keys distinct per tool (Assets: `feedback`, `sidebar*`; Events: `mle-feedback`); `theme` is the one shared key on purpose (Assets, Events and the landing). The landing page reads Assets' `theme`.
- **Versions in release order.** Wherever RPG Maker versions are listed (pages, JSON-LD, llms.txt, READMEs, share images): 2000, 2003, XP, VX, VX Ace, MV, MZ.
- **Share images** (`scripts/og-images.mjs`): versions in release order, the platforms (Windows, macOS, Android, iOS), the ways a game opens (folder, archive, files, link) and each tool's own features. Never a game's folder or file names, and never downloading or ZIP export (the cards sell looking inside a game, not taking files out).
- **Brand: MakerLens.** Magnifier mark, green `--a` action colour, "Maker**Lens** + suffix" wordmark.
- **One design system.** Assets' `css/tokens.css` is the source; Events keeps a verbatim copy (each tool must also run on its own, so it cannot link `/assets/`), and `scripts/check-site.mjs` fails the build if `/events/css/tokens.css` differs from `/assets/css/tokens.css`.
- **One entity graph (SEO).** JSON-LD uses shared `@id`s: `/#website`, `/#author`, `/assets/#app` (MakerLens Assets), `/events/#app` (MakerLens Events). The landing page declares all four; each tool page repeats its own `@id` and links back with `isPartOf`. Keep names and `applicationCategory` the same on both sides.
- **Support (`/support.html`, `/support/vi/`).** One "give" card in the page head with two tabs (`js/support.js`; without JS both panels show, stacked): `#international` (the tip platform, today Ko-fi: `https://ko-fi.com/makerlens`) and `#vietnam` (bank transfer), plus `#other` below (ways to help without money). The English page opens on `#international`, the Vietnamese one on `#vietnam` (`data-default`); the address hash picks a tab and a tab click updates it. The Vietnam panel (two columns once the card is 560px wide: details left, QR card right; amounts 20k, 50k, Other) draws a VietQR code in the page for the chosen amount, always static (`01` = `11`) so the banking app still lets the visitor change it, with the transfer note in field 62/08 (`vietqr()` in `js/support.js`, EMVCo fields from the bank app's own QR in the `data-*` of `.qr-box`, so a code without an amount equals the bank's; encoder `js/vendor/qrcode.js`, qrcode-generator, MIT; tested in `tests/support.test.mjs`), shows the bank details with Copy buttons, a Save QR Image button (a phone cannot scan its own screen) and an "I've sent it" button that shows a thank-you on the visitor's word: nothing is checked, sent, stored or counted. `site/img/support-qr-vn.png` (the bank app's card) is the `<noscript>` fallback. Every footer and the landing's closing section link the Support page, never the platform itself (the platform may change to PayPal or another: change it in the two Support pages only; `tests/site.test.mjs` fails if `ko-fi.com` appears on any other page). Plain links only: no widget or script of the platform, so the CSP stays as it is. The page says what support is for: keeping MakerLens free for everyone. Before changing what it says a tip is for or brings, or adding anything for supporters, ask the owner (the decision and its wording rules are kept outside the repo). The VietQR code sits in a card like the bank app's own (white in both themes, the bank's mark above, VietQR and napas 247 below, cropped from the bank app's image into `site/img/logo-*.png`, which people trust), and Save QR Image draws the same card.

## Guides (`/guides/`)

Static how-to pages, one search intent each, that end in a tool. Same chrome and CSS as Legal (`.page-head`, `.doc` with a `.toc`), plus `.crumbs`, `ol.howto` and one `.g-fig` SVG.

- **URL format:** `/guides/<tool>/<topic>/` (file `site/guides/<tool>/<topic>/index.html`). `<tool>` is the path of the tool the guide opens first (`assets`, `events`); `<topic>` is the search keyword the page answers, 1–2 lowercase words (`a-z0-9`, one hyphen at most): the file format when the page is about one (`rpgmvp`, `rgss3a`), else a noun (`dialogue`, `endings`), versions as numbers (`2000-2003`). `/guides/` is the hub; `/guides/assets/` and `/guides/events/` have no page and 301 to it (`_redirects`). `scripts/check-site.mjs` and `tests/site.test.mjs` enforce the format.
- **Each guide:** a title in the family format with no "extract" (lead with viewing and reading; file formats are fine), a 150–160 character description, `og:*` with the tool's own share image, and JSON-LD `@graph`: `WebPage` (`isPartOf /#website`, `about` the tool's `@id`), `HowTo` (the same steps as the page, `tool` = the tool's `@id`) and a `BreadcrumbList`. List it on `/guides/`, in `sitemap.xml` and `llms.txt`, and link it from the home page FAQ and the tool's `faq.html` ("Step-by-step guides" line).
- **Content rules:** say only what the tools' LEGAL.md, README and FAQ say (re-check the code for limits: the graph draws 5 node kinds, conditions show what is tested, not the value); keys come from the game or the user, never worked out from the files; Assets guides carry the "Who this is for" block of LEGAL.md's intended users and link `/legal.html`; illustrations are made-up SVG/pixel art drawn 320 units wide (text >= 14 units, so >= 12px at 320px), never game screenshots.

## Page titles (all MakerLens pages, this repo and both tools)

One format, so search results look like one family:

```
<title>{Topic} — {Qualifier} | MakerLens</title>
```

- **Brand last, always `| MakerLens`** (never "MakerLens Events/Assets" as the suffix: the tool name is already in the topic or the entity graph). Inside the title use an em dash ` — ` between topic and qualifier, never `:`; no other separators.
- **Topic first** and keyword-first: what people search ("RPG Maker Asset Viewer", "RPG Maker Event Viewer", "… FAQ"; keep "extract" out of titles and descriptions). The qualifier lists what is supported or what it does (engines, `.rpgmvp, .png_`, "2000 to MZ, All Versions").
- **About 60 characters** (hard max 65, counted as shown: `&amp;` is one) so Google does not truncate; Title Case; `&` is written `&amp;` in HTML.
- **`og:title` and `twitter:title` equal `<title>`** (set them together).
- Secondary pages keep the tool's topic: `{Topic} FAQ — {Qualifier} | MakerLens`. Utility pages are short: `Privacy — … | MakerLens`, `Page Not Found | MakerLens`. Vietnamese pages (`…/vi/`) use sentence case in Vietnamese and the same `| MakerLens` suffix.
- JSON-LD `name` is the entity name (`MakerLens`, `MakerLens Assets`, `MakerLens Events`), not the page title.

Current titles:

| Page | Title |
|---|---|
| `/` | RPG Maker Tools Online — Asset & Event Viewer \| MakerLens |
| `/assets/` | RPG Maker Asset Viewer — Images, Audio, Archives \| MakerLens |
| `/assets/faq.html` | RPG Maker Asset Viewer FAQ — .rpgmvp, .rgss3a \| MakerLens |
| `/privacy.html` (the old `/assets/privacy.html` redirects here) | Privacy — Anonymous Stats, No Uploads \| MakerLens |
| `/legal.html` | Legal — Intended Use & Takedowns \| MakerLens |
| `/terms.html` | Terms of Use — Free, As Is, No Account Needed \| MakerLens |
| `/copyright.html` | Copyright — Report an Infringement \| MakerLens |
| `/support.html` | Support MakerLens — Tips for Free RPG Maker Tools \| MakerLens |
| `/support/vi/` | Ủng hộ MakerLens — Mời cà phê hoặc chuyển khoản QR \| MakerLens |
| `/privacy/vi/` | Quyền riêng tư — Thống kê ẩn danh, không tải lên \| MakerLens |
| `/terms/vi/` | Điều khoản sử dụng — Miễn phí, nguyên trạng \| MakerLens |
| `/copyright/vi/` | Bản quyền — Báo cáo vi phạm \| MakerLens |
| `/legal/vi/` | Pháp lý — Mục đích sử dụng và yêu cầu gỡ bỏ \| MakerLens |
| `/guides/` | RPG Maker Viewer Guides — Images, Archives, Events \| MakerLens |
| `/guides/assets/rpgmvp/` | RPG Maker Image Viewer — Open .rpgmvp & .png_ Files \| MakerLens |
| `/guides/assets/rgss3a/` | RGSS3A Viewer — Open VX Ace, VX & XP Archives \| MakerLens |
| `/guides/assets/2000-2003/` | RPG Maker 2000 & 2003 Viewer — .xyz Images & Events \| MakerLens |
| `/guides/events/dialogue/` | Read RPG Maker Events & Dialogue — No Editor Needed \| MakerLens |
| `/guides/events/endings/` | RPG Maker Ending Conditions — Find Hidden Routes \| MakerLens |
| `/events/` | RPG Maker Event Viewer — Flow Graph & Scenes \| MakerLens |
| `/events/faq.html` | RPG Maker Event Viewer FAQ — Folders, Scenes, Saves \| MakerLens |
| 404 | Page Not Found \| MakerLens |

## Releases

`.github/workflows/release.yml` (release-please, via agent-toolkit's shared `release.yml@v0`, same as rpgmaker-web-toolkit) keeps a `chore(main): release X.Y.Z` PR up to date from the Conventional Commits on `main` (`feat:` → minor, `fix:` → patch, `feat!:` → major; `docs:` `ci:` `chore:` `refactor:` `test:` alone make no release). Merging it tags `vX.Y.Z` and creates the GitHub Release; nothing is attached (the site is deployed by makerlens' `deploy.yml`). The first release is `v1.0.0` (`initial-version`). So squash-merge PRs with a Conventional Commit title, and never edit `CHANGELOG.md` or `version.txt` by hand.
