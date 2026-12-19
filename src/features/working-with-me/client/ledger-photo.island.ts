import { $, reducedMotion } from '@/shared/dom';

const hover = matchMedia('(hover:hover) and (pointer:fine)');

// A stance with a photo opens in place: the photo joins the row and everything under it slides down (FLIP, transform only).
// Hovering the row opens it; touch and keyboard use the button.
export const mount = (row: HTMLElement) => {
  const btn = $<HTMLButtonElement>('.lg-open', row);
  const fig = $<HTMLElement>('.lg-fig', row);
  if (!btn || !fig) return;
  const set = (open: boolean) => {
    if (open === !fig.hidden) return;
    const rows = [...(row.parentElement?.children ?? [])];
    const below = rows.slice(rows.indexOf(row) + 1);
    const ft = $('footer');
    if (ft) below.push(ft);
    const before = below.map((el) => el.getBoundingClientRect().top);
    btn.setAttribute('aria-expanded', String(open));
    fig.hidden = !open;
    if (reducedMotion.matches) return;
    below.forEach((el, i) => {
      const dy = (before[i] ?? 0) - el.getBoundingClientRect().top;
      if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.23,1,.32,1)' });
    });
  };
  // the photo is lazy and hidden; start fetching it when the pointer or focus first comes near
  const warm = () => $<HTMLImageElement>('img', fig)?.setAttribute('loading', 'eager');
  row.addEventListener('pointerenter', warm, { once: true });
  btn.addEventListener('focus', warm, { once: true });
  btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
  // a short wait, so a pointer passing over while scrolling does not open it
  let timer = 0;
  row.addEventListener('pointerenter', () => {
    if (hover.matches) timer = window.setTimeout(() => set(true), 120);
  });
  row.addEventListener('pointerleave', () => {
    clearTimeout(timer);
    if (hover.matches) set(false);
  });
};
