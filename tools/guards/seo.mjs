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

if (errors.length) {
  console.log(errors.map((e) => `  ${e}`).join('\n'));
  console.log(`seo: ${errors.length} problem(s)`);
  process.exit(1);
}
console.log(`seo: ok (${ROUTES.length} routes)`);
