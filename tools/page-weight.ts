import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import type { AstroIntegration } from 'astro';
import { routeJs } from './guards/route-js.mjs';

// A page that says how heavy it is writes this token; the build replaces it with the page's gzipped KB.
const TOKEN = '__PAGE_KB__';

const gz = (s: string | Buffer) => gzipSync(s).length;
// The HTML (CSS is inlined into it) plus every JS file the page loads with no click, each gzipped, to the nearest KB.
const weigh = (dir: string, html: string) => Math.round((gz(html) + routeJs(dir, html).files.reduce((n, f) => n + gz(readFileSync(join(dir, '_astro', f))), 0)) / 1024);

export const pageWeight = (): AstroIntegration => ({
  name: 'page-weight',
  hooks: {
    'astro:build:done': ({ dir, logger }) => {
      const root = fileURLToPath(dir);
      const pages = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
      for (const page of pages) {
        const file = join(root, page);
        const template = readFileSync(file, 'utf8');
        if (!template.includes(TOKEN)) continue;
        let kb = weigh(root, template);
        let html = template.replaceAll(TOKEN, String(kb));
        // the number itself changes the size: measure once more, and inject again if the rounding moved
        const again = weigh(root, html);
        if (again !== kb) html = template.replaceAll(TOKEN, String((kb = again)));
        writeFileSync(file, html);
        logger.info(`${page}: ${kb} KB`);
      }
      const left = pages.filter((page) => readFileSync(join(root, page), 'utf8').includes(TOKEN));
      if (left.length) throw new Error(`page-weight: ${TOKEN} left in ${left.join(', ')}`);
    },
  },
});
