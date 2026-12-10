// Local Lighthouse: builds nothing, serves dist/ through tools/serve-dist.mjs (brotli, immutable caching),
// runs the five routes on mobile and desktop three times each and prints the median run.
// Usage: npm run lh [-- --dir dist --runs 3 --port 4510]
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { computeMedianRun } from 'lighthouse/core/lib/median-run.js';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const DIR = arg('dir', 'dist');
const RUNS = Number(arg('runs', 3));
const PORT = Number(arg('port', 4510));
const ROUTES = ['/', '/work/', '/working-with-me/', '/projects/', '/photos/', '/req/'];
// /req/ is noindex on purpose (the film only makes sense opened from home), so its one crawlability audit is skipped
const SKIP = { '/req/': ['is-crawlable'] };
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'];

if (!existsSync(DIR)) {
  console.error(`${DIR}/ does not exist. Run npm run build first.`);
  process.exit(1);
}

const server = spawn(process.execPath, ['tools/serve-dist.mjs', DIR, String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve) => server.stdout.once('data', resolve));
const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-first-run'] });

const rows = [];
const failures = [];
try {
  for (const route of ROUTES) {
    for (const form of ['mobile', 'desktop']) {
      const runs = [];
      for (let i = 0; i < RUNS; i++) {
        const result = await lighthouse(
          `http://127.0.0.1:${PORT}${route}`,
          { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: CATEGORIES, skipAudits: SKIP[route] },
          form === 'desktop' ? desktopConfig : undefined,
        );
        if (result) runs.push(result.lhr);
      }
      const lhr = computeMedianRun(runs);
      const score = (c) => Math.round((lhr.categories[c]?.score ?? 0) * 100);
      const audit = (id) => lhr.audits[id]?.numericValue ?? NaN;
      rows.push({
        route,
        form,
        perf: score('performance'),
        a11y: score('accessibility'),
        bp: score('best-practices'),
        seo: score('seo'),
        lcp: `${(audit('largest-contentful-paint') / 1000).toFixed(2)} s`,
        tbt: `${Math.round(audit('total-blocking-time'))} ms`,
        cls: audit('cumulative-layout-shift').toFixed(3),
      });
      // anything that cost a point in the gated categories, from the median run
      for (const c of ['accessibility', 'best-practices', 'seo']) {
        for (const ref of lhr.categories[c]?.auditRefs ?? []) {
          const a = lhr.audits[ref.id];
          if (ref.weight > 0 && a && a.score !== null && a.score < 1) failures.push(`${route} ${form} ${c}: ${a.id} (${a.title})`);
        }
      }
    }
  }
} finally {
  chrome.kill();
  server.kill();
}

const head = ['route', 'form', 'perf', 'a11y', 'bp', 'seo', 'lcp', 'tbt', 'cls'];
const width = head.map((h) => Math.max(h.length, ...rows.map((r) => String(r[h]).length)));
const line = (cells) => cells.map((c, i) => String(c).padEnd(width[i])).join('  ');
console.log(`\nLighthouse, median of ${RUNS}, ${DIR}/ served with brotli\n`);
console.log(line(head));
for (const r of rows) console.log(line(head.map((h) => r[h])));
if (failures.length) console.log(`\nAudits below 100%:\n  ${[...new Set(failures)].join('\n  ')}`);
const missed = rows.filter((r) => r.a11y < 100 || r.bp < 100 || r.seo < 100 || Number(r.cls) > 0);
process.exit(missed.length ? 1 : 0);
