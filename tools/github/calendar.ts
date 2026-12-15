import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AstroIntegration } from 'astro';

const FILE = 'src/content/data/github-calendar.json';
const attr = (tag: string, name: string) => tag.match(new RegExp(`${name}="([^"]+)"`))?.[1];

// The public contributions page needs no token; any change in its markup that this misses throws, and the snapshot stays.
const parse = (html: string, year: number): [string, number][] => {
  const counts = new Map<string, number>();
  for (const [, id, n] of html.matchAll(/for="(contribution-day-component-[\d-]+)"[^>]*>(\d+|No) contributions? on/g)) counts.set(id!, n === 'No' ? 0 : Number(n));
  const days = [...html.matchAll(/<td[^>]*data-date="[^"]+"[^>]*>/g)].map(([tag]): [string, number] => {
    const date = attr(tag, 'data-date')!;
    const n = counts.get(attr(tag, 'id') ?? '');
    if (n === undefined) throw new Error(`no count for ${date}`);
    return [date, n];
  });
  const mine = days.filter(([d]) => d.startsWith(`${year}-`)).sort(([a], [b]) => a.localeCompare(b));
  if (mine.length < 365) throw new Error(`only ${mine.length} days parsed`);
  return mine;
};

// Refreshes the committed snapshot at build time; if the fetch or the parse fails the snapshot stays as it is.
export const githubCalendar = ({ login }: { login: string }): AstroIntegration => ({
  name: 'github-calendar',
  hooks: {
    'astro:config:setup': async ({ command, logger }) => {
      if (command !== 'build') return;
      const year = new Date().getUTCFullYear();
      try {
        const res = await fetch(`https://github.com/users/${login}/contributions?from=${year}-01-01&to=${year}-12-31`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const days = parse(await res.text(), year);
        const total = days.reduce((sum, [, n]) => sum + n, 0);
        const json = `{\n  "login": "${login}",\n  "year": ${year},\n  "fetchedAt": "${new Date().toISOString().slice(0, 10)}",\n  "total": ${total},\n  "days": [\n${days.map(([d, n]) => `    ["${d}", ${n}]`).join(',\n')}\n  ]\n}\n`;
        const path = join(process.cwd(), FILE);
        if (readFileSync(path, 'utf8') !== json) writeFileSync(path, json);
        logger.info(`${total} contributions in ${year}`);
      } catch (e) {
        logger.warn(`GitHub calendar fetch failed (${(e as Error).message}); using the committed ${FILE}`);
      }
    },
  },
});
