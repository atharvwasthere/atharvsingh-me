// The JS files a built page loads with no click: its entry modules with their static imports (the entry's dynamic
// imports are the island loader, one per island type), and the chunk of every island on the page with all its imports.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const STATIC = /(?:import|from)\s*["']\.\/([^"']+\.js)["']/g;
const ANY = /(?:import|from)\s*\(?\s*["'`]\.\/([^"'`]+\.js)["'`]/g;

/** @param {string} dir built site root @param {string} html the page @param {(file: string) => boolean} [skip] chunks to leave out */
export const routeJs = (dir, html, skip = () => false) => {
  const assets = readdirSync(join(dir, '_astro')).filter((f) => f.endsWith('.js'));
  const files = new Set();
  const walk = (file, re) => {
    if (files.has(file) || skip(file)) return;
    files.add(file);
    for (const [, dep] of readFileSync(join(dir, '_astro', file), 'utf8').matchAll(re)) walk(dep, re);
  };
  for (const [, src] of html.matchAll(/<script[^>]*type="module"[^>]*src="\/_astro\/([^"]+)"/g)) walk(src, STATIC);
  const missing = [];
  for (const name of new Set([...html.matchAll(/data-island="([^"]+)"/g)].map((m) => m[1]))) {
    const chunk = assets.find((f) => f.startsWith(`${name}.island.`));
    if (chunk) walk(chunk, ANY);
    else missing.push(name);
  }
  return { files: [...files], missing };
};
