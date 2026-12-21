// SEO guard over dist/: what a crawler without JS sees. Run after npm run build.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = process.argv[2] ?? 'dist';
const json = (f) => JSON.parse(readFileSync(new URL(`../../src/content/${f}`, import.meta.url), 'utf8'));
const site = json('data/site.json');
const work = json('data/work.json');
const projects = json('data/projects.json');

const ROUTES = ['/', '/work/', '/working-with-me/', '/projects/', '/photos/', '/404.html'];
const file = (route) => join(DIR, route.endsWith('.html') ? route : `${route}index.html`);
const html = Object.fromEntries(ROUTES.map((r) => [r, readFileSync(file(r), 'utf8')]));

const errors = [];
const fail = (route, msg) => errors.push(`${route}: ${msg}`);

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
// the page's text as a crawler without JS reads it: tags and scripts out, whitespace collapsed
const text = (h) =>
  decode(h.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const squash = (s) => s.replace(/\s+/g, ' ').trim();

// 8a. main content is in the HTML
const MUST = {
  '/': site.personas.find((p) => p.id === 'anyone').text.flatMap((seg) => seg.t.split('\n')).map(squash).filter((s) => s.length > 3),
  '/work/': [...work.page.results.map((r) => r.after), ...work.employers.map((e) => e.name)],
  '/projects/': projects.builds.map((b) => b.name),
};
for (const [route, needles] of Object.entries(MUST)) {
  const body = text(html[route]);
  for (const n of needles) if (!body.includes(n)) fail(route, `"${n}" is not in the HTML`);
}

// 8b. every image has an alt; a non-empty alt names one photo only
for (const route of ROUTES) {
  const byAlt = new Map();
  for (const [img] of html[route].matchAll(/<img\b[^>]*>/g)) {
    const alt = /\salt(?:="([^"]*)")?[\s>/]/.exec(img);
    if (!alt) {
      fail(route, `img without alt: ${img.slice(0, 80)}`);
      continue;
    }
    const value = alt[1] ?? '';
    if (!value) continue;
    const src = /\ssrc="([^"]*)"/.exec(img)?.[1].replace(/\/w\d+\.\w+$/, '') ?? img;
    byAlt.set(value, new Set([...(byAlt.get(value) ?? []), src]));
  }
  for (const [alt, srcs] of byAlt) if (srcs.size > 1) fail(route, `${srcs.size} different images share the alt "${alt}"`);
}

const ORIGIN = site.links.site;
const CDN = process.env.PUBLIC_MEDIA_BASE ?? 'https://cdn.atharvsingh.me';
const attr = (h, re) => decode(re.exec(h)?.[1] ?? '');
const indexable = ROUTES.filter((r) => !/<meta name="robots" content="noindex"/.test(html[r]));

// 9a. title, description and canonical: present, and no two routes share one
for (const [what, re, routes] of [
  ['title', /<title>([^<]*)<\/title>/, ROUTES],
  ['description', /<meta name="description" content="([^"]*)"/, ROUTES],
  ['canonical', /<link rel="canonical" href="([^"]*)"/, indexable],
]) {
  const seen = new Map();
  for (const r of routes) {
    const v = attr(html[r], re);
    if (!v) fail(r, `no ${what}`);
    else if (seen.has(v)) fail(r, `same ${what} as ${seen.get(v)}`);
    else seen.set(v, r);
    if (what === 'canonical' && v && !v.endsWith('/')) fail(r, `canonical ${v} has no trailing slash`);
  }
}

// 9b. JSON-LD parses, and every {"@id"} reference resolves inside its own graph
for (const r of ROUTES) {
  for (const [, raw] of html[r].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let graph;
    try {
      graph = JSON.parse(raw)['@graph'] ?? [];
    } catch (e) {
      fail(r, `JSON-LD does not parse: ${e.message}`);
      continue;
    }
    const ids = new Set(graph.map((n) => n['@id']));
    const refs = [];
    const walk = (o) => {
      if (!o || typeof o !== 'object') return;
      const keys = Object.keys(o);
      if (keys.length === 1 && keys[0] === '@id') refs.push(o['@id']);
      else Object.values(o).forEach(walk);
    };
    graph.forEach(walk);
    for (const ref of refs) if (!ids.has(ref)) fail(r, `JSON-LD reference ${ref} is not in the graph`);
  }
}

// 9c. every og:image is served by the media origin (a local build points at /__media; ask the CDN for the same key)
const images = new Map(ROUTES.map((r) => [attr(html[r], /<meta property="og:image" content="([^"]*)"/), r]));
await Promise.all(
  [...images].map(async ([src, r]) => {
    if (!src) return fail(r, 'no og:image');
    const url = src.replace(`${ORIGIN}/__media`, CDN);
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10_000) }).catch((e) => ({ status: e.message }));
    if (res.status !== 200) fail(r, `og:image ${url} returned ${res.status}`);
  }),
);

// 9d. every link in llms.txt / llms-full.txt that points into the site lands on a real route and anchor
for (const name of ['llms.txt', 'llms-full.txt']) {
  const body = readFileSync(join(DIR, name), 'utf8');
  for (const [, href] of body.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) {
    const u = new URL(href);
    if (u.origin !== ORIGIN) continue;
    let page;
    try {
      page = readFileSync(join(DIR, u.pathname.endsWith('/') ? `${u.pathname}index.html` : u.pathname), 'utf8');
    } catch {
      fail(`/${name}`, `${href}: no such route`);
      continue;
    }
    const id = decodeURIComponent(u.hash.slice(1));
    if (id && !new RegExp(`\\sid="${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(page)) fail(`/${name}`, `${href}: no #${id} on the page`);
  }
}

// 9e. every indexable route is in the sitemap
const sitemap = readFileSync(join(DIR, 'sitemap-0.xml'), 'utf8');
for (const r of indexable) if (!sitemap.includes(`<loc>${ORIGIN}${r}</loc>`)) fail(r, 'not in the sitemap');

if (errors.length) {
  console.log(errors.map((e) => `  ${e}`).join('\n'));
  console.log(`seo: ${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`seo: ok (${ROUTES.length} routes)`);
