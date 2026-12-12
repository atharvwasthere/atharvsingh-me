// The egg loads on the first hover, tap or keypress; events that land while it loads are replayed once it mounts.
export const mount = (box: HTMLElement): void => {
  const ac = new AbortController();
  let ready: Promise<(e: Event) => void> | undefined;
  const go = (e: Event) => {
    ready ??= import('./github-year').then((m) => (ac.abort(), m.mount(box)));
    void ready.then((handle) => handle(e));
  };
  for (const t of ['pointerover', 'click'] as const) box.addEventListener(t, go, { signal: ac.signal });
  addEventListener('keydown', go, { signal: ac.signal });
};
