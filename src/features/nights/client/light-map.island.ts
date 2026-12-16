import { $, $$ } from '@/shared/dom';

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// Shows the night photo within 35 minutes of the visitor's hour (round the clock); with none that close the block stays hidden.
const NEAR = 35;

export const mount = (root: HTMLElement) => {
  const now = $('#lt-now', root);
  const nights = $$<HTMLLIElement>('.lt-field li', root).filter((li) => /^\d\d:\d\d$/.test(li.dataset.t ?? ''));
  if (!now || !nights.length) return;
  const update = () => {
    const d = new Date();
    const m = d.getHours() * 60 + d.getMinutes();
    const gap = (li: HTMLLIElement) => Math.min(Math.abs(mins(li.dataset.t!) - m), 1440 - Math.abs(mins(li.dataset.t!) - m));
    const near = nights.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    const pick = gap(near) <= NEAR ? near : null;
    root.hidden = !pick;
    for (const li of nights) li.hidden = li !== pick;
    if (pick) now.textContent = `It’s ${clock(m)} for you. This one is from ${pick.dataset.when}\u00a0·\u00a0${pick.dataset.t}.`;
  };
  update();
  // a tab left open for hours (or restored by the back button) re-reads the clock when it is seen again
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && update());
  addEventListener('pageshow', (e) => e.persisted && update());
};
