// The year fills in, day by day, the first time the strip scrolls into view.
// The hover notes load on the first hover or tap; events that land while they load are replayed once they mount.
const EASE = 'cubic-bezier(.23,1,.32,1)';

export const mount = (box: HTMLElement): void => {
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const rects = [...box.querySelectorAll('rect[data-n]')];
  const stagger = Math.min(4, 1200 / rects.length);
  new IntersectionObserver(
    ([e], seen) => {
      if (!e?.isIntersecting) return;
      seen.disconnect();
      if (still.matches) return;
      rects.forEach((r, i) => r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: i * stagger, easing: EASE, fill: 'backwards' }));
    },
    { threshold: 0.4 },
  ).observe(box);

  const ac = new AbortController();
  let ready: Promise<(e: Event) => void> | undefined;
  const go = (e: Event) => {
    ready ??= import('./github-year').then((m) => (ac.abort(), m.mount(box)));
    void ready.then((handle) => handle(e));
  };
  for (const t of ['pointerover', 'click'] as const) box.addEventListener(t, go, { signal: ac.signal });
};
