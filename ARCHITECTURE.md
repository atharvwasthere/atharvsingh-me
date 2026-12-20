# atharvsingh.me — Astro front-end architecture (for review)

Status: **proposal, nothing built.** 17 Nov 2026. Replaces the TanStack Start proposal of 16 Nov.

The handoff (`handoff/portfolio-handoff/HANDOFF.md`) stays the source of truth for design, content, routes, interactions, accessibility, SEO/GEO and Lighthouse targets. Only its framework guidance changes: every mention of TanStack Start in §0, §7 and §11 is superseded by this document.

How to read the claims:

- **Measured** = I ran it, in a throwaway project (Astro 7.4.12, Node 26).
- **Docs** = read from the current Astro or Cloudflare docs. The Astro pages I read were the v6 branch; the installed version is 7, so Phase 0 re-checks each one.
- **From memory** = not checked; Phase 0 confirms it before anything depends on it.

---

## 1. What I read first

**Handoff and briefs.** HANDOFF.md in full, plus BRIEF, ROUND6, ROUND7, LAB, LAB2, decisions, the performance report, the accessibility/performance critique and the mobile critique.

**Canvas.** The index (66 boards on 8 pages) and the source of R6Home, R6HomePhone, R6MovieHall, R7Home, R7HomePhone, R7Work, R7WorkingWithMe, R7Projects, R7MovieHall, Lab3Days and WSDays. I diffed the visible text of each R6/R7 board against its static prototype.

**Prototypes.** Ran `refined/` and `r7/` locally and looked at every section at 1440, and the hero at phone width. The bundled full-page screenshots are blank below Days, so I did not rely on them.

### What the canvas pass found

| # | Finding | What I'll do |
|---|---|---|
| 1 | Board text matches the static prototypes everywhere; the only differences are the boards' template placeholders | Static prototypes are safe as the markup and CSS source |
| 2 | **Hand edit on R7 Working With Me:** the "I'll make it work, I'm insane" photo sits under "What can teammates expect from him?", with no caption. The static file still has it in the header with a caption | Canvas wins; this matches the handoff |
| 3 | **R6MovieHall looks damaged:** The Martian tile has become an 8 px wide rotated text block and a stray "Anjaana Anjaani" label sits outside the frame. R7MovieHall is clean | Build the hall from the R6 home section, not the standalone board. Tell me if the change was intended |
| 4 | R6 home still carries handwritten notes on Work, How I Work and A Week, which the rules now ban | Ship only the two hero marks ("old CS papers", "slow"). All other notes stay off until you approve them |
| 5 | R7 home Work still shows the bullets §3 removes, and Go work under Powerplay | §3 overrides |
| 6 | R7 Days has timestamps, "EDITED" badges, the "by the clock" slideshow and the day/night slider | Not built: §1 bans the labels, §6 makes these sections placeholders, and neither interaction is in the §7 island list |
| 7 | The workspace boards carry the photo id in each image's `alt`, a 12-column desktop grid (24 px gutters, 64 px edges) and a 4-column phone grid (12 px gutters, 16 px edges) | The canvas importer in §7.5 relies on exactly this |

---

## 2. Decisions I need from you

| # | Decision | My recommendation |
|---|---|---|
| 1 | Photo delivery from R2: pre-generated sizes, or Cloudflare's on-the-fly image transformations (§7.2) | Pre-generated sizes |
| 2 | Is `cdn.atharvsingh.me` the media domain? It resolves to Cloudflare and returns 404 at its root (measured) | Tell me the domain and bucket name |
| 3 | Does the "everything in R2" rule cover the hero film, its posters, movie posters and quote stills too | Yes: no raster image or video in the repo at all |
| 4 | Where is `portfolio-v2`? I found no such folder or branch | New repo, in `~/Projects/atharvsingh-me` |
| 5 | Three content items that may break the "never publish" rule (§6.3) | Drop the first, you decide the other two |
| 6 | Movie hall board (finding 3) | Ignore the standalone board |

I'm using `~/Projects/atharvsingh-me`, created yesterday for this work. It holds only this document and the extracted handoff.

---

## 3. Rendering strategy

**Every route is a static HTML file.** Astro `output: 'static'`, four pages, no adapter and no server code.

**Measured on a throwaway build:**

| | Result |
|---|---|
| A page with no script | 0 bytes of JavaScript |
| A page with one lazy island | 1.1 KB gzip loader, plus the island's own chunk fetched when it nears the viewport |
| CSS | Inlined into the page |
| Invalid content data | Build exits 1 and names the file and field |

For comparison, the TanStack Start page I measured yesterday shipped 110 KB gzip before any site code.

### Three tiers of interactivity

1. **HTML and CSS only.** Everything that can be: persona switching (radios and `:has()`), layout, hover states, the composition system.
2. **Vanilla TypeScript islands.** Small controllers that enhance HTML the server already rendered. Every MVP interaction is in this tier.
3. **React islands.** None in the MVP, and `@astrojs/react` is not installed. The Hairline drawer has a vanilla API, so it does not need React either. A React island is justified only when a component has state too tangled for a controller; adding the integration later touches one config line and no existing code.

### Island contract

- The server HTML is complete and readable with JavaScript off. This is also the GEO requirement.
- An island root is `data-island="name"`, with `data-on="load|idle|visible"` and an optional JSON props script inside.
- One loader finds roots and dynamic-imports `features/*/client/<name>.island.ts` on the trigger, then calls `mount(el, props)`.
- Native controls first: radios, `<input type="range">`, `<button>`, `<details>`.
- One shared media controller for the hero film. Every play path checks user-paused, visible, reduced motion and Save-Data, which fixes the reduced-motion restart bug in the R5 critique.

### Islands and budgets (gzip)

| Island | Route | Trigger | Budget |
|---|---|---|---|
| Persona deep link (`?for=`) | / | inline in `<head>` | 0.3 KB |
| Phone menu sheet | all | load | 0.7 KB |
| Hero video controller | / | idle | 1.5 KB |
| Hero marks (two notes) | / | idle | 2 KB |
| Nights light map | / | visible | 2.5 KB + data |
| Quotes shelf | / | visible | 1 KB |
| Drag through a day | / | visible | 2.5 KB |
| Case-study steppers | /work | visible | 1.5 KB |
| Paper shelf | /projects | visible | 1.5 KB + Hairline drawer 8.4 KB |

Enforced in CI: home ≤ 15 KB total, /work and /working-with-me ≤ 5 KB, /projects ≤ 5 KB plus the lazy drawer. Home DOM ≤ 1,200 nodes (R7 home is 1,024 today, measured).

The persona deep link is the one inline script. A static page cannot vary by query string, so a few lines in `<head>` check the right radio before first paint.

### CSS and fonts

- **Plain CSS, ported from the prototype stylesheets**, split per feature, with tokens in one file. No Tailwind, no CSS-in-JS. The prototype CSS is the contrast-measured source.
- `build.inlineStylesheets: 'always'`, which is what the prototype's Lighthouse numbers were measured with. If home HTML grows past its budget, the below-the-fold CSS moves to one hashed file.
- **Fonts:** self-hosted, already subset, through Astro's fonts API with `display: optional` and generated fallback metrics (docs). Only the hero statement face is preloaded. Nanum Pen Script loads after idle, on home only.
- `content-visibility: auto` on the below-the-fold home sections, as in R6.
- No client router and no view-transition script. Navigation is normal page loads, with speculation rules for prefetch (from memory: Chromium only, harmless elsewhere).

---

## 4. Folder structure

```text
atharvsingh-me/
  astro.config.ts
  wrangler.jsonc
  public/                  _headers, robots.txt, favicon.svg
  src/
    content.config.ts      collections + zod schemas
    content/
      data/                site, work, how-i-work, projects, writing, papers,
                           films, quotes, schedule, learning, lights  (.json)
      photos/registry.json photo metadata + R2 keys, no binaries
      compositions/        days.json, nights.json, curiosities.json, ...
    pages/                 index, work, working-with-me, projects (.astro)
                           llms.txt.ts, llms-full.txt.ts, dev/compositions.astro
    layouts/               BaseLayout.astro
    features/
      site/                Nav, MenuSheet, Footer, SkipLink
      seo/                 Seo.astro, jsonld.ts, llms.ts
      hero/                Hero, PersonaSwitcher, HeroFilm, HeroMarks
      work/                WorkSection (home)
      how-i-work/          HowIWorkTeaser (home)
      days/  nights/  writing/
      curiosities/         Interests, Archive, MovieHall, QuotesShelf
      week/                DayTimeline
      recruiter/           /work sections, CaseStudy, Stepper
      working-with-me/
      projects/            MainBuilds, PaperShelf, InferencePath, Tools, Earlier
      photos/              Composition, Spread, Slot, Photo + lib/
    shared/                islands.ts, media-controller.ts, dom.ts, tbc.ts
    styles/                tokens.css, base.css
    assets/                fonts/, logos/ (SVG only)
  tools/
    media/                 ingest.ts, verify.ts
    compositions/          import-canvas.ts, check.ts
    guards/                no-binaries.ts, banned-strings.ts
    contrast/              ported from handoff tools/
  tests/                   e2e/, static/, media/, visual/, lighthouse/
  handoff/                 git-ignored (it contains photographs)
```

### What goes where inside a feature

```text
features/week/
  DayTimeline.astro        rendering only: props in, HTML out
  day-timeline.css         styles for this feature
  client/day-timeline.island.ts   interaction only
  lib/schedule.ts          pure functions, unit-tested
```

### Boundaries

- **Pages are the only place that reads content.** A page calls the collections and passes typed props down. Components never fetch.
- **Dependency direction:** pages → features → shared. A feature may import `photos`, `site` and `shared`, and no other feature.
- **Rendering, interaction and logic never share a file.** `.astro` files contain no client logic; `client/` files create no markup beyond toggling state on what the server rendered; `lib/` files touch neither the DOM nor the content layer.
- **`tools/` never ships.** Nothing under `src/` imports from it.

---

## 5. Data flow

```text
content/*.json ──zod (build)──▶ typed collections ──▶ pages ──props──▶ feature components ──▶ HTML
                                                        │
photos/registry.json ─────────────────────────────────▶ Photo.astro ──▶ <picture> with R2 URLs
compositions/*.json ──────────────────────────────────▶ Composition.astro
                                                        │
                              island props (JSON script) ──▶ client/*.island.ts
```

Nothing is fetched in the browser for content. The only runtime data is the light-map points, which the island reads from a JSON script already in the page.

---

## 6. Content layer

### 6.1 Collections

Astro content collections with the `file()` loader and zod from `astro/zod` (measured: works, and a schema violation fails the build). One schema per file; TypeScript types are inferred from the schemas.

### 6.2 Rules enforced at build

- **Unconfirmed values.** A field is either a value or `{ "tbc": "what is missing" }`. The schema says per field whether tbc renders a visible placeholder or hides the block (Working With Me hides). A tbc link never renders an `<a>`.
- **Banned strings.** The build fails on "Searchroot" or "Show as a table" in content or output HTML.
- **References resolve.** Every quote still, composition slot and section photo must exist in the registry.
- **One placement per photo id** site-wide, and alt text on every placed photo. Both fail the build.
- **Schedule.** While `confirmed: false` the timeline shows the "illustrative" label. Flipping the flag is the whole change.
- **Quotes.** One `quotes.json` drives the shelf. A new quote is a data edit.

### 6.3 Content migration is the first build task

`r7/_src/content.json` does not include the §3 corrections. I'll write the new files from it, apply §3, and give you the diff to sign off before any page uses it.

Three items need your call under "never publish internal Powerplay details":

1. **"VAPT #3 frontend fix"** is a security finding. I'll drop it unless you say otherwise.
2. **"the ops head who runs the Jira board says…" with ticket counts.** §3 removes it from home; does it stay on /work?
3. **"Built with teammate Vibhanshu"** on the Sarvam project: a named person, though not a Powerplay colleague.

---

## 7. Image architecture

### 7.1 The rule, and how it is enforced

No photograph is ever in the repository, `public/` or `src/assets/`. The app holds metadata, composition JSON and R2 object keys.

- `tools/guards/no-binaries.ts` fails CI if any raster image or video is tracked by git or appears in `dist/`, outside a short allowlist (favicon).
- Photos never go through Astro's `<Image>`. Astro would download and re-emit remote images into `dist/` at build, which is exactly what the rule forbids. The media domain is not added to `image.domains`.
- `handoff/` is git-ignored, because the bundle contains photographs.

### 7.2 Delivery: two options

| | A. Pre-generated sizes in R2 | B. Originals in R2, transformed at the edge |
|---|---|---|
| What is public | Web sizes only, up to 3200 px. Masters stay private | The original file: its path is in every transformation URL |
| Bytes served | Fixed at ingest, content-hashed, cached forever | Produced on first request per size, then cached |
| Limits | None | 5,000 unique transformations a month on the free plan; past that, new sizes return an error (docs) |
| Lighthouse repeatability | Same bytes every run | First hit after a cache eviction is slower |
| Work | An ingest script encodes and uploads | No encoding step; one URL builder |
| Markup | `<picture>` with AVIF and WebP sources | One `srcset`, format negotiated by the edge |

**Recommendation: A.** Your full-resolution masters stay private, and nothing about delivery can vary between runs. The cost is the ingest script, which is needed in either option to upload files and record dimensions.

Switching later is confined to one function, `mediaUrl()`.

### 7.3 Ingest (option A)

`tools/media/ingest.ts` runs on your machine, never in CI:

1. Reads a master from the photo library outside the repo. Uses the graded version when one exists; the original is never written to.
2. Encodes AVIF and WebP at 480 / 700 / 1000 / 1600 / 2400 / 3200, never above the source width. 2400 and 3200 only for photos that a composition uses as a bleed or an anchor.
3. Uploads to `photos/<id>/<hash>/w<width>.<ext>` with `Cache-Control: public, max-age=31536000, immutable`. A regrade produces a new hash, so no cache ever needs purging.
4. Writes metadata back to `registry.json`: key prefix, hash, intrinsic width and height, available widths, average luminance, a dominant colour.

R2 credentials live in your environment. CI has none and needs none: the build only writes URLs.

`tools/media/verify.ts` runs in CI and requests every URL the build references. A missing object fails the build before deploy.

### 7.4 Registry and markup

Per photo: `id`, `key`, `hash`, `width`, `height`, `widths`, `alt`, `graded`, `shot`, `facing`, `focal {x,y}`, `symmetric`, `leadingLines?`, `luminance`, `colour`. Seeded from `assets/catalog.json` (207 photos) and `photo-picks.json` (106 picks). `shot`, `facing` and `focal` are pre-filled once and then corrected by hand.

`Photo.astro` emits a `<picture>` with explicit `width` and `height`, `decoding="async"`, `loading="lazy"`, and the dominant colour as background, so there is no layout shift and no flash. Exactly one image per route is eager with `fetchpriority="high"`.

`sizes` is computed per slot from the composition: slot width % × min(viewport, 1760 px) on desktop, slot width % × (viewport − 32 px) on phone. A Playwright check fails if a declared size is off the rendered width by more than 1.4× or less than 0.75×, the prototype's rule.

The hero film, its posters, movie posters and quote stills follow the same path (decision 3). The media domain is a second origin, so home gets a `preconnect` to it and a media-split `preload` for the poster. The performance report says home's LCP element is the hero text, not the poster; Phase 0 measures whether the extra origin changes that.

### 7.5 Compositions

The `photo-lab3/spreads.py` model, unchanged:

```ts
Section = { id, title, dark?, spreads: Spread[] }
Spread  = { bleed?, gap?, desktop: Layout, phone: Layout }
Layout  = { h, slots: Slot[] }           // h in % of composition width
Slot    = { photoId, x, y, w, h, objectPosition?, z?, lift? } | { island, x, y, w, h }
```

- `Composition` → `Spread` → `Slot`, server-rendered, no JavaScript.
- The spread is `container-type: inline-size`, capped at 1760 px and centred; slots are positioned in `cqw`, so a spread scales as one piece. Bleeds ignore the cap.
- **Desktop and phone are separate layouts.** One `<img>` per photo per spread carries both geometries as CSS custom properties, switched by a media query. A photo missing from one layout is `display: none` there.
- "Each device downloads only its own layout's photos" depends on lazy images inside `display: none` not being fetched (from memory). A Playwright test asserts it by watching requests at 390 and 1440.
- Each photo section ships with a plain placeholder composition, as the handoff asks.

**From the canvas to data** (`tools/compositions/import-canvas.ts`): read a workspace board, keep images inside the desktop or phone frame, group into spreads by vertical gaps, convert px to % of the content width (1312 or 358), snap x and width to the nearest column edge when within half a gutter and warn otherwise, write the JSON and show a diff. It never writes to the canvas.

**Checks** (`tools/compositions/check.ts`): the six rules from the handoff, as warnings in dev and as overlays on a dev-only `/dev/compositions` page that is excluded from the build output.

---

## 8. Deployment and caching

**Site: Cloudflare Workers static assets.** Cloudflare's docs recommend it over Pages for new static sites. The config is a `wrangler.jsonc` pointing at `dist/`. A small Worker (`worker/index.ts`) runs only for `POST /e`, the analytics beacon from `src/shared/track.ts`: it writes one row per beacon to the D1 database `atharvsingh-me-events` (schema in `migrations/`, no IP, no cookies) and `npm run stats` prints the report. Every page is still served straight from assets.

**Media: the R2 bucket on its custom domain.** A custom domain is required for R2 objects to be cached at the edge (docs).

| What | Where | Cache-Control |
|---|---|---|
| HTML, `llms*.txt`, `sitemap*.xml`, `robots.txt` | Workers assets | `public, max-age=0, must-revalidate` (the default, docs) |
| `/_astro/*` (hashed JS, CSS, fonts) | Workers assets | `public, max-age=31536000, immutable`, set in `public/_headers` |
| Photos, posters, video | R2 media domain | `public, max-age=31536000, immutable`, set on the object at upload |
| Preview hostnames | Workers | `X-Robots-Tag: noindex` |

Trailing-slash behaviour between Astro's output and Workers assets is confirmed in Phase 0, so canonicals never redirect.

---

## 9. Testing and performance regression

| Command | What it checks |
|---|---|
| `check` | Types, lint, content schemas, banned strings, photo references, duplicate placement, alt text, no binaries |
| `test:unit` | Pure functions in `lib/` (schedule maths, `sizes`, composition checks) |
| `test:e2e` | Playwright: persona switch and `?for=` link, menu (Escape, outside click, focus return), light map, quotes shelf (arrows, Escape, tap), day timeline (keyboard, weekday/Sat/Sun, play, back to now), drawer, steppers |
| `test:static` | Content present with JavaScript off; one h1; no dead `#` links; JS and DOM budgets; no horizontal scroll at 390; touch targets ≥ 24 px |
| `test:media` | No video request under reduced motion or Save-Data; phone does not fetch desktop-only photos; declared `sizes` vs rendered width |
| `test:visual` | Screenshots at 390 / 768 / 1440 / 2560 for the four routes |
| `test:contrast` | Hero text over 12 frames × 5 personas × 4 widths |
| `lh` | Lighthouse CI, 4 routes × mobile and desktop, median of 3 |

Lighthouse: the target is unchanged, 100 in all four categories on every route. Accessibility, best practices and SEO are gated at 100 and CLS at 0. For performance I propose failing the build below 98 rather than below 100, because the handoff's own runs vary by ±3 on an unchanged build. Say if you want the hard 100 gate.

Runs happen in two places. On every pull request, against `dist/` served locally with brotli, the way the prototype numbers were taken. Before cut-over, against the deployed preview hostname, so the real edge and the real media domain are measured.

CI is GitHub Actions: `check` → build → `media:verify` → tests → `lh` → deploy preview.

---

## 10. SEO and GEO

- **Per route:** one `Seo.astro` in the layout head, fed by a typed object: title, description, canonical, Open Graph and Twitter tags.
- **JSON-LD:** generated from content, one graph per page. Home is `ProfilePage` with `mainEntity` Person `@id https://atharvsingh.me/#person`. /work references the same `@id`. /projects emits `SoftwareSourceCode` / `CreativeWork` per project. Writing links to the blog's URLs and does not claim the articles.
- **Stable anchors:** each project and case study gets an id from its content key.
- **Files:** `@astrojs/sitemap` (measured: works), `robots.txt`, and `llms.txt` / `llms-full.txt` as Astro endpoints generated from the same content.
- **Entity consistency:** name and role title come from one field and are used everywhere.
- **OG images:** one 1200×630 JPEG per route, stored on the media domain. The design is open, so the first version is a plain placeholder.
- **LinkedIn, email, résumé:** tbc, so they are left out of `sameAs` and render no link.

---

## 11. Migration and cut-over

**Current state (measured):** `atharvsingh.me` is on GitHub Pages, `blogs.atharvsingh.me` is on Vercel, DNS is on Cloudflare.

1. Build in the new repo. `~/Projects/Portfolio` and its `gh-pages` branch are never modified.
2. Deploy to a preview hostname such as `next.atharvsingh.me`.
3. All gates green there, including Lighthouse against the real edge.
4. You review on the preview hostname.
5. Cut over: point the apex at the Worker.
6. Rollback: restore the four GitHub Pages A records.

`blogs.atharvsingh.me` is a separate DNS record on a separate host and a separate codebase. No step touches it.

---

## 12. Build order after approval

0. **Phase 0, proof.** An empty four-route shell deployed to the preview hostname, with one photo served from R2 and Lighthouse run on it. This confirms every "from memory" and "docs" item above.
1. Content files and schemas, with the §3 corrections, for your sign-off.
2. /work, /working-with-me, /projects.
3. Home: hero, then the static sections.
4. Islands, one at a time, each with its test.
5. Photo system: registry, ingest, placeholder compositions.
6. SEO/GEO files, OG placeholder, full CI gates.
7. Cut-over, when you decide.

Nothing from the handoff's backlog (§10) is built, and none of it is blocked: per-persona notes are data plus the existing marks island, and the Working With Me illustrations would be one more lazy island.
