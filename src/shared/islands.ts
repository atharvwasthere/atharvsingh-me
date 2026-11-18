type Island = { mount: (el: HTMLElement) => void };
type Trigger = 'load' | 'idle' | 'visible';

const loaders = import.meta.glob<Island>('../features/*/client/*.island.ts');

const run = (el: HTMLElement) => {
  const key = Object.keys(loaders).find((k) => k.endsWith(`/${el.dataset.island}.island.ts`));
  const load = key ? loaders[key] : undefined;
  if (!load) return;
  void load().then((m) => m.mount(el));
};

const idle = (fn: () => void) =>
  'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 400);

for (const el of document.querySelectorAll<HTMLElement>('[data-island]')) {
  const on = (el.dataset.on ?? 'visible') as Trigger;
  if (on === 'load') run(el);
  else if (on === 'idle') idle(() => run(el));
  else {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          run(el);
        }
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
  }
}
