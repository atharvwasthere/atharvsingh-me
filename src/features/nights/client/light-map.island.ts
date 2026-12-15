import { $, $$ } from '@/shared/dom';

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// Shows the night photo nearest the visitor's hour (±60 min, round the clock), else the next one after it.
export const mount = (root: HTMLElement) => {
  const now = $('#lt-now', root);
  const nights = $$<HTMLLIElement>('.lt-field li', root).filter((li) => /^\d\d:\d\d$/.test(li.dataset.t ?? ''));
  if (!now || !nights.length) return;
  const update = () => {
    const d = new Date();
    const m = d.getHours() * 60 + d.getMinutes();
    const gap = (li: HTMLLIElement) => Math.min(Math.abs(mins(li.dataset.t!) - m), 1440 - Math.abs(mins(li.dataset.t!) - m));
    const ahead = (li: HTMLLIElement) => (mins(li.dataset.t!) - m + 1440) % 1440 || 1440;
    const near = nights.reduce((a, b) => (gap(b) < gap(a) ? b : a));
    const pick = gap(near) <= 60 ? near : nights.reduce((a, b) => (ahead(b) < ahead(a) ? b : a));
    for (const li of nights) li.hidden = li !== pick;
    now.textContent =
      `It’s ${clock(m)} for you. ` +
      (pick === near && gap(near) <= 60
        ? `This one is from ${pick.dataset.when}\u00a0·\u00a0${pick.dataset.t}.`
        : `Nothing at this hour. The next one is from ${pick.dataset.when}\u00a0·\u00a0${pick.dataset.t}.`);
  };
  update();
  // a tab left open for hours (or restored by the back button) re-reads the clock when it is seen again
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && update());
  addEventListener('pageshow', (e) => e.persisted && update());
};
