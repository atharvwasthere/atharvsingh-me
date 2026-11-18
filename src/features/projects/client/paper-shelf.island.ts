import { $, $$, props } from '@/shared/dom';
import { DEFAULT_DRAWER, ORDER, isStatus, sayFor, type Shelf, type Status } from '../lib/shelf';

const STEP: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

export const mount = async (ps: HTMLElement): Promise<void> => {
  const hl = $('#ps-hl', ps);
  const say = $('#ps-say', ps);
  if (!hl || !say) return;
  const data = props<Shelf>(ps);
  const btns = $$<HTMLButtonElement>('.ps-b', ps);
  const pressed = btns.find((b) => b.getAttribute('aria-pressed') === 'true')?.dataset.s;
  let cur: Status = isStatus(pressed) ? pressed : DEFAULT_DRAWER;
  let fig = false;
  let fromFig = false;

  // Point at the drawer's front, as the pointer would, so a button or key opens the real figure too.
  const openDrawer = (s: Status) => {
    const svg = fig ? $<SVGSVGElement>('svg', hl) : null;
    if (!svg) return;
    const fronts = svg.querySelectorAll(':scope > g > g');
    const g = fronts.item(fronts.length - 3 + (2 - ORDER.indexOf(s)));
    if (!g) return;
    const bb = g.getBoundingClientRect();
    fromFig = true;
    hl.dispatchEvent(
      new PointerEvent('pointermove', { clientX: bb.left + bb.width * 0.3, clientY: bb.top + bb.height * 0.55, pointerType: 'mouse', bubbles: true }),
    );
    fromFig = false;
  };

  const pick = (s: Status, viaFig = false) => {
    cur = s;
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === s)));
    $$('.ps-list', ps).forEach((l) => {
      l.hidden = l.dataset.s !== s;
    });
    say.textContent = sayFor(s, data[s].length);
    if (!viaFig) openDrawer(s);
  };

  btns.forEach((b, i) => {
    b.addEventListener('click', () => {
      if (isStatus(b.dataset.s)) pick(b.dataset.s);
    });
    b.addEventListener('keydown', (e) => {
      const d = STEP[e.key];
      if (!d) return;
      e.preventDefault();
      const next = btns[Math.max(0, Math.min(2, i + d))];
      if (!next || !isStatus(next.dataset.s)) return;
      next.focus();
      pick(next.dataset.s);
    });
  });

  try {
    const { drawer } = await import('@lucasmarkes/hairline');
    drawer(hl, {
      theme: 'light',
      intensity: 0.55,
      label: hl.getAttribute('aria-label') ?? undefined,
      onRead: (text) => {
        const s = ORDER[Number(/drawer (\d)/.exec(text)?.[1]) - 1];
        if (s && !fromFig) pick(s, true);
      },
    });
    fig = true;
    openDrawer(cur);
    hl.addEventListener('pointerleave', () => setTimeout(() => openDrawer(cur), 30));
  } catch {
    hl.classList.add('ps-nofig');
  }
};
