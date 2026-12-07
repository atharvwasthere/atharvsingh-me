# atharvsingh.me

Atharv Singh's personal site. Astro 7, static output, four routes (`/`, `/work/`, `/working-with-me/`, `/projects/`) plus `llms.txt` and `llms-full.txt`. Interactive parts are small vanilla TypeScript islands; everything else is HTML and CSS. The design and the rules behind it are in `ARCHITECTURE.md` and `handoff/portfolio-handoff/HANDOFF.md`.

## Run it locally

Node 22.23 or newer (Astro 7's minimum).

```sh
npm install
npm run media:local   # copies the hero film and the movie posters from handoff/ into .media/ (git-ignored)
npm run dev           # http://localhost:4321, /__media/ is served from .media/
```

`.media/` stands in for the media domain. Without it the site still builds and runs; the film and the posters just don't load.

## Build, serve, check

| Command | What it does |
|---|---|
| `npm run build` | Builds the static site into `dist/` |
| `npm run serve` | Serves `dist/` at http://127.0.0.1:4321 with brotli and immutable caching for `/_astro/`, like the real edge. `node tools/serve-dist.mjs <dir> <port>` for another folder or port |
| `npm run check` | `astro check` (types, 0 errors expected), then `tools/guards/no-binaries.mjs` (no raster image or video in the repo or in `dist/`) and `tools/guards/banned-strings.mjs` ("Searchroot", "Show as a table") |
| `npm run lint` | ESLint over `src` and `tools`. On a slow machine, lint only the files you changed: `npx eslint <files>` |
| `npm run lh` | Lighthouse on the four routes, mobile and desktop, median of 3 runs, against `dist/` served locally. Build first. Exits 1 if accessibility, best practices or SEO is below 100 or CLS is above 0 |

Content is validated with zod when the site builds: a wrong field fails the build and names the file and field.

## Where content lives

All copy and data are JSON in `src/content/`, validated by `src/content/schema.ts` and loaded through `src/content/index.ts`. Pages read from `@/content` and pass props down; components never read files.

| File | What it holds |
|---|---|
| `data/site.json` | Name, role, links, hero personas and the two hero notes, page titles and descriptions |
| `data/work.json` | Employers, the homepage bullets, the /work results, skills, education |
| `data/how-i-work.json` | The three homepage questions and the /working-with-me questions |
| `data/projects.json`, `data/papers.json`, `data/learning.json` | /projects |
| `data/writing.json` | Blog posts and the paper series |
| `data/films.json`, `data/curiosities.json`, `data/quotes.json` | Personal Curiosities |
| `data/schedule.json` | Drag through a day |
| `data/lights.json` | The Nights light map |
| `photos/registry.json` | Every photo: id, alt text, size, media key |
| `compositions/*.json` | Photo layouts for Days and Nights |

A value that is not confirmed yet is written as `{ "tbc": "what is missing" }`. It renders as a visible placeholder (or is hidden, where the page says so) and never as a link.

Common edits:

- **A new quote:** add an object to `quotes` in `data/quotes.json` with an `id`, a `group` (`keep` or `said`), the `line`, and optionally `source`, `credit` and `still` (a photo id from the registry). The shelf gets a new rectangle; no code changes.
- **Real schedule hours:** each day (`Mon` to `Sun`) in `data/schedule.json` is a 24-letter string, one letter per hour from midnight, using the category codes: `j` day job, `p` side projects, `r` reading & papers, `w` writing, `c` cafés & people, `z` sleep. `dayTypes` picks which day stands for "a weekday". Edit the strings, then set `"confirmed": true` to drop the "illustrative" labels.
- **A paper's status:** set `status` in `data/papers.json` to `done`, `now` or `next`. The paper moves to that drawer on /projects.

## Photos: placeholders now, real photos later

Every photograph is a neutral placeholder: `src/features/photos/Photo.astro` renders a blank image with the photo's proportions while its registry entry has `"key": null`. No photograph, poster, still or video is ever committed; `npm run check` fails if one is.

To make a photo real, upload its web sizes to the media domain and fill its registry entry:

```json
{
  "id": "0f973e9d",
  "key": "photos/0f973e9d",
  "hash": "3f9a1c",
  "widths": [480, 700, 1000, 1600],
  "width": 1050,
  "height": 1400,
  "alt": "..."
}
```

The page then requests `<PUBLIC_MEDIA_BASE>/<key>/<hash>/w<width>.avif` and `.webp` for each width, with `sizes` computed from where the photo sits. A new `hash` gives new URLs, so a regraded photo never needs a cache purge.

### Seeing the handoff photos locally

```bash
npm run media:photos   # copies the handoff's photos into .media/photos/ (git-ignored)
npm run dev:photos     # dev server with PUBLIC_PHOTOS=local
```

With `PUBLIC_PHOTOS=local`, a photo whose registry `key` is still null shows `.media/photos/<id>.webp` instead of the placeholder; a real `key` always wins. Without the flag nothing changes. The whole switch is `src/features/photos/lib/local.ts` plus one line in `Photo.astro`; delete both once the photos are on R2. For a production-like local build: `PUBLIC_PHOTOS=local npm run build && npm run serve`.

`PUBLIC_MEDIA_BASE` sets the media origin at build time, for example `PUBLIC_MEDIA_BASE=https://media.example.com npm run build`. It defaults to `/__media`, which is the local `.media/` folder. Every media URL goes through `mediaUrl()` in `src/shared/media.ts`.

Photo layouts live in `src/content/compositions/`. A section is a list of spreads; each spread has a desktop and a phone layout of slots (`photoId`, `x`, `y`, `w`, `h` in % of the composition width). Replacing a placeholder composition with a real one is a data edit. Each photo id may be placed once on the whole site; a second placement fails the build.

## Deployment

Deliberately not set up. There is no hosting config, no CI and no DNS change in this repo; the current production site is untouched.
