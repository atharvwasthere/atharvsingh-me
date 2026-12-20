// Cookieless analytics: page views, engaged time, scroll depth and a few named clicks, sent to /e (worker/index.ts).
// Off on localhost, under automation, with Do Not Track / GPC, and after ?notrack (?track turns it back on).
const q = new URLSearchParams(location.search);
const store = (s: Storage, key: string, value?: string | null) => {
  try {
    if (value === undefined) return s.getItem(key);
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {}
  return null;
};
if (q.has('notrack')) store(localStorage, 'notrack', '1');
if (q.has('track')) store(localStorage, 'notrack', null);
const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
const off =
  store(localStorage, 'notrack') === '1' ||
  nav.webdriver ||
  nav.globalPrivacyControl === true ||
  nav.doNotTrack === '1' ||
  (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !q.has('track'));

if (!off) {
  const id = () => Math.random().toString(36).slice(2, 10);
  const session = store(sessionStorage, 'sid') ?? id();
  store(sessionStorage, 'sid', session);
  const view = id();
  const send = (body: Record<string, string | number>) =>
    navigator.sendBeacon('/e', JSON.stringify({ p: location.pathname, s: session, v: view, w: innerWidth, ...body }));
  const ev = (e: string, x = '') => send({ k: 'event', e, x });

  send({ k: 'view', r: document.referrer, u: q.get('utm_source') ?? q.get('ref') ?? '' });

  // engaged time is sent in slices: one each time the page is hidden or left
  let since = document.hidden ? 0 : performance.now();
  let scroll = 0;
  const depth = () => {
    const h = document.documentElement.scrollHeight;
    scroll = Math.max(scroll, Math.min(100, Math.round(((scrollY + innerHeight) / h) * 100)));
  };
  depth();
  addEventListener('scroll', depth, { passive: true });
  const slice = () => {
    if (since) send({ k: 'time', ms: Math.round(performance.now() - since), sc: scroll });
    since = 0;
  };
  document.addEventListener('visibilitychange', () => (document.hidden ? slice() : (since = performance.now())));
  addEventListener('pagehide', slice);

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t instanceof HTMLInputElement && t.name === 'for') ev('persona', t.value);
  });
  document.addEventListener(
    'click',
    (e) => {
      const t = e.target instanceof Element ? e.target : null;
      const note = t?.closest('.sl-b');
      if (note) return ev('note', note.closest<HTMLElement>('[data-for]')?.dataset.for ?? '');
      const a = t?.closest('a');
      if (!a) return;
      const u = new URL(a.href, location.href);
      const host = u.hostname.replace(/^www\./, '');
      if (u.protocol === 'mailto:') ev('email');
      else if (u.pathname.endsWith('.pdf')) ev('resume');
      else if (host === 'linkedin.com') ev('linkedin');
      else if (host === 'github.com') ev('github', u.pathname);
      else if (host.startsWith('blogs.')) ev('blog', u.pathname);
      else if (u.host !== location.host) ev('out', host);
      else if (a.matches('.hire')) ev('hire');
      else if (a.matches('.cta')) ev('cta', u.pathname);
    },
    true,
  );
}
