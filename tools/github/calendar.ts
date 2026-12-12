import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AstroIntegration } from 'astro';

const FILE = 'src/content/data/github-calendar.json';
const QUERY = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;

type Calendar = { totalContributions: number; weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };

// Refreshes the committed snapshot at build time; with no token or a failed fetch the snapshot stays as it is.
export const githubCalendar = ({ login }: { login: string }): AstroIntegration => ({
  name: 'github-calendar',
  hooks: {
    'astro:config:setup': async ({ command, logger }) => {
      if (command !== 'build') return;
      const token = process.env.GITHUB_TOKEN;
      if (!token) return logger.warn(`GITHUB_TOKEN not set; using the committed ${FILE}`);
      const year = new Date().getUTCFullYear();
      try {
        const res = await fetch('https://api.github.com/graphql', {
          method: 'POST',
          headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: QUERY, variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` } }),
        });
        const body = (await res.json()) as { data?: { user?: { contributionsCollection: { contributionCalendar: Calendar } } } };
        const cal = body.data?.user?.contributionsCollection.contributionCalendar;
        if (!res.ok || !cal) throw new Error(`HTTP ${res.status}`);
        const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => `    ["${d.date}", ${d.contributionCount}]`);
        const json = `{\n  "login": "${login}",\n  "year": ${year},\n  "fetchedAt": "${new Date().toISOString().slice(0, 10)}",\n  "total": ${cal.totalContributions},\n  "days": [\n${days.join(',\n')}\n  ]\n}\n`;
        const path = join(process.cwd(), FILE);
        if (readFileSync(path, 'utf8') !== json) writeFileSync(path, json);
        logger.info(`${cal.totalContributions} contributions in ${year}`);
      } catch (e) {
        logger.warn(`GitHub calendar fetch failed (${(e as Error).message}); using the committed ${FILE}`);
      }
    },
  },
});
