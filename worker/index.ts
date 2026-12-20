// Runs only for POST /e (wrangler.jsonc run_worker_first); everything else is a static asset.
// Writes one row per beacon to D1 after responding. Stores no IP: visitor is HMAC(VISITOR_SALT, day|ip|ua), cut to 16 hex.
interface D1 {
  prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } };
}
interface Env {
  ASSETS: { fetch(r: Request): Promise<Response> };
  DB: D1;
  VISITOR_SALT?: string;
}
interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|fetch|curl|wget|python|monitor/i;
const KINDS = new Set(['view', 'time', 'event']);
const ID = /^[a-z0-9]{1,16}$/;
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, max: number) => (typeof v === 'number' && v >= 0 ? Math.min(Math.round(v), max) : 0);

const visitorId = async (salt: string, ip: string, ua: string) => {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(salt), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const day = new Date().toISOString().slice(0, 10);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${day}|${ip}|${ua}`)));
  return [...sig.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

const record = async (request: Request, text: string, env: Env) => {
  const ua = request.headers.get('user-agent') ?? '';
  const site = request.headers.get('sec-fetch-site');
  if (!ua || BOT.test(ua) || (site && site !== 'same-origin')) return;
  if (text.length > 2048) return;
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return;
  }
  const kind = str(b.k, 8);
  const path = str(b.p, 200);
  const session = str(b.s, 16);
  const pv = str(b.v, 16);
  if (!KINDS.has(kind) || !path.startsWith('/') || !ID.test(session) || !ID.test(pv)) return;
  const name = str(b.e, 20);
  if (kind === 'event' && !/^[a-z]+$/.test(name)) return;

  let ref = '';
  try {
    const host = new URL(str(b.r, 500)).hostname.replace(/^www\./, '');
    if (host !== new URL(request.url).hostname) ref = host;
  } catch {}
  const w = num(b.w, 10000);
  const device = w < 600 ? 'phone' : w < 1024 ? 'tablet' : 'desktop';
  const country = (request as Request & { cf?: { country?: string } }).cf?.country ?? '';
  const ip = request.headers.get('cf-connecting-ip') ?? '';
  const visitor = env.VISITOR_SALT ? await visitorId(env.VISITOR_SALT, ip, ua) : '';

  await env.DB.prepare(
    'INSERT INTO events (ts, kind, path, name, value, ref, src, country, device, visitor, session, pv, ms, scroll) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(Date.now(), kind, path, name, str(b.x, 120), ref, str(b.u, 40).toLowerCase(), country, device, visitor, session, pv, num(b.ms, 3_600_000), num(b.sc, 100))
    .run();
};

export default {
  async fetch(request: Request, env: Env, ctx: Ctx) {
    if (new URL(request.url).pathname !== '/e') return env.ASSETS.fetch(request);
    // the body has to be read before responding; the insert runs after
    if (request.method === 'POST') {
      const text = await request.text().catch(() => '');
      ctx.waitUntil(record(request, text, env).catch((e: unknown) => console.error('beacon', e)));
    }
    return new Response(null, { status: 204 });
  },
};
