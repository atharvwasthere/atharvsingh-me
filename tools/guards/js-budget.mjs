// JS each route ships without a click: inline scripts, the entry module, and the chunk of every island on the page
// (load, idle and visible all arrive unprompted), each with its static and dynamic imports. Only chunks named in
// ON_CLICK (fetched on a user's click) are left out. Gzip sizes. Run after npm run build.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIR = process.argv[2] ?? 'dist';
// /projects: 5 KB plus the Hairline drawer, which loads on mount (ARCHITECTURE.md). /404: the same for the plug.
// /req/: the request film's island, its bundled timeline and the loader.
const BUDGETS = { '/': 15, '/work/': 5, '/working-with-me/': 5, '/projects/': 11, '/photos/': 15, '/404.html': 11, '/req/': 10 };
const assets = readdirSync(join(DIR, '_astro')).filter((f) => f.endsWith('.js'));
const gz = (s) => gzipSync(s).length;
const ON_CLICK = [];
// Chunks an island fetches only once the visitor scrolls near what they draw: left out of first load, held to their own budget.
const ON_SCROLL = { 'wall-figures': 17 };
const later = (file) => Object.keys(ON_SCROLL).some((name) => file.startsWith(`${name}.`));

// The entry's dynamic imports are the island loader (one per island type), so the entry follows static imports only.
const STATIC = /(?:import|from)\s*["']\.\/([^"']+\.js)["']/g;
const ANY = /(?:import|from)\s*\(?\s*["'`]\.\/([^"'`]+\.js)["'`]/g;
const withImports = (file, seen, re = ANY) => {
  if (seen.has(file) || later(file) || ON_CLICK.some((c) => c.test(file))) return;
  seen.add(file);
  const code = readFileSync(join(DIR, '_astro', file), 'utf8');
  for (const [, dep] of code.matchAll(re)) withImports(dep, seen, re);
};

let failed = false;
for (const [route, kb] of Object.entries(BUDGETS)) {
  const page = route.endsWith('.html') ? join(DIR, route) : join(DIR, route, 'index.html');
  if (!existsSync(page)) continue;
  const html = readFileSync(page, 'utf8');
  const inline = [...html.matchAll(/<script(?![^>]*\b(?:src|type="application\/(?:ld\+)?json"))[^>]*>([\s\S]*?)<\/script>/g)];
  const files = new Set();
  for (const [, src] of html.matchAll(/<script[^>]*type="module"[^>]*src="\/_astro\/([^"]+)"/g)) withImports(src, files, STATIC);
  const islands = [...html.matchAll(/data-island="([^"]+)"/g)].map((m) => m[1]);
  for (const name of new Set(islands)) {
    const chunk = assets.find((f) => f.startsWith(`${name}.island.`));
    if (chunk) withImports(chunk, files);
    else console.log(`  ${route}: no chunk found for island "${name}"`);
  }
  const bytes = inline.reduce((n, m) => n + gz(m[1]), 0) + [...files].reduce((n, f) => n + gz(readFileSync(join(DIR, '_astro', f))), 0);
  const over = bytes > kb * 1024;
  failed ||= over;
  console.log(`${over ? 'OVER' : 'ok  '} ${route.padEnd(18)} ${(bytes / 1024).toFixed(2)} KB of ${kb} KB  (${files.size} files)`);
}
for (const [name, kb] of Object.entries(ON_SCROLL)) {
  const file = assets.find((f) => f.startsWith(`${name}.`));
  if (!file) continue;
  const bytes = gz(readFileSync(join(DIR, '_astro', file)));
  const over = bytes > kb * 1024;
  failed ||= over;
  console.log(`${over ? 'OVER' : 'ok  '} ${`${name} (on scroll)`.padEnd(18)} ${(bytes / 1024).toFixed(2)} KB of ${kb} KB`);
}
process.exit(failed ? 1 : 0);
