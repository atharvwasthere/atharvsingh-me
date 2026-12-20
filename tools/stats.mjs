// Terminal report of the site's own analytics (worker/index.ts writes them to D1).
// npm run stats [-- --days 30] [-- --local]. Uses your wrangler login; --local reads the wrangler dev database.
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const days = Number(args[args.indexOf('--days') + 1]) || 7;
const local = args.includes('--local');
const since = Date.now() - days * 86_400_000;
const W = `ts >= ${since}`;
// days are cut in this machine's timezone, not UTC
const TZ = `'${-new Date().getTimezoneOffset()} minutes'`;

const QUERIES = {
  totals: `SELECT
      (SELECT count(*) FROM events WHERE ${W} AND kind = 'view') AS views,
      (SELECT count(DISTINCT visitor) FROM events WHERE ${W} AND kind = 'view' AND visitor != '') AS visitors,
      (SELECT count(DISTINCT session) FROM events WHERE ${W} AND kind = 'view') AS sessions,
      (SELECT round(sum(ms) / 1000.0 / max(1, count(DISTINCT pv))) FROM events WHERE ${W} AND kind = 'time') AS avg_s`,
  daily: `SELECT date(ts / 1000, 'unixepoch', ${TZ}) AS day, count(*) AS views, count(DISTINCT session) AS sessions
    FROM events WHERE ${W} AND kind = 'view' GROUP BY day ORDER BY day`,
  pages: `SELECT v.path, count(*) AS views,
      (SELECT round(avg(t.s)) FROM (SELECT sum(ms) / 1000.0 AS s FROM events WHERE ${W} AND kind = 'time' AND path = v.path GROUP BY pv) t) AS avg_s,
      (SELECT round(avg(t.sc)) FROM (SELECT max(scroll) AS sc FROM events WHERE ${W} AND kind = 'time' AND path = v.path GROUP BY pv) t) AS scroll
    FROM events v WHERE ${W} AND v.kind = 'view' GROUP BY v.path ORDER BY views DESC LIMIT 15`,
  referrers: `SELECT CASE WHEN ref = '' THEN '(direct)' ELSE ref END AS source, count(*) AS views
    FROM events WHERE ${W} AND kind = 'view' GROUP BY source ORDER BY views DESC LIMIT 10`,
  campaigns: `SELECT src AS tag, count(*) AS views FROM events WHERE ${W} AND kind = 'view' AND src != '' GROUP BY src ORDER BY views DESC LIMIT 10`,
  countries: `SELECT country, count(*) AS views FROM events WHERE ${W} AND kind = 'view' GROUP BY country ORDER BY views DESC LIMIT 10`,
  devices: `SELECT device, count(*) AS views FROM events WHERE ${W} AND kind = 'view' GROUP BY device ORDER BY views DESC`,
  clicks: `SELECT name AS event, count(*) AS n, count(DISTINCT session) AS sessions FROM events WHERE ${W} AND kind = 'event' GROUP BY name ORDER BY n DESC`,
  detail: `SELECT name AS event, value, count(*) AS n FROM events WHERE ${W} AND kind = 'event' AND value != ''
    GROUP BY name, value ORDER BY name, n DESC`,
};

const names = Object.keys(QUERIES);
const sql = names.map((k) => QUERIES[k].replace(/\s+/g, ' ')).join('; ');
let out;
try {
  out = execFileSync(
    'npx',
    ['-y', 'wrangler@4', 'd1', 'execute', 'atharvsingh-me-events', local ? '--local' : '--remote', '--json', '--command', sql],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 32 << 20 },
  );
} catch (e) {
  console.error(String(e.stdout || e.stderr || e.message).trim());
  process.exit(1);
}
const results = Object.fromEntries(JSON.parse(out).map((r, i) => [names[i], r.results]));

const bold = (s) => `\x1b[1m${s}\x1b[0m`;
const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const table = (title, rows, cols) => {
  console.log(`\n${bold(title)}`);
  if (!rows.length) return console.log(dim('  nothing yet'));
  const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c] ?? '–').length)));
  console.log(dim('  ' + cols.map((c, i) => (i ? c.padStart(w[i]) : c.padEnd(w[i]))).join('  ')));
  for (const r of rows) console.log('  ' + cols.map((c, i) => (i ? String(r[c] ?? '–').padStart(w[i]) : String(r[c] ?? '–').padEnd(w[i]))).join('  '));
};

const t = results.totals[0] ?? {};
console.log(bold(`\natharvsingh.me, last ${days} day${days === 1 ? '' : 's'}`) + dim(local ? '  (local dev database)' : ''));
console.log(`  ${t.views} views · ${t.visitors} visitors · ${t.sessions} sessions · ${t.avg_s ?? 0} s engaged per view`);

const daily = results.daily;
const peak = Math.max(1, ...daily.map((d) => d.views));
console.log(`\n${bold('by day')}`);
if (!daily.length) console.log(dim('  nothing yet'));
for (const d of daily) console.log(`  ${d.day}  ${'█'.repeat(Math.max(1, Math.round((d.views / peak) * 30)))} ${d.views} ${dim(`(${d.sessions} sessions)`)}`);

table('pages', results.pages, ['path', 'views', 'avg_s', 'scroll']);
table('where they came from', results.referrers, ['source', 'views']);
if (results.campaigns.length) table('?ref= / ?utm_source= tags', results.campaigns, ['tag', 'views']);
table('countries', results.countries, ['country', 'views']);
table('devices', results.devices, ['device', 'views']);
table('clicks', results.clicks, ['event', 'n', 'sessions']);
table('click detail', results.detail, ['event', 'value', 'n']);
console.log(dim('\n  avg_s: engaged seconds per view (tab visible). scroll: deepest point reached, % of the page.\n'));
