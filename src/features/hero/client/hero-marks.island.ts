import { $$, reducedMotion } from '@/shared/dom';

type Box = { x: number; y: number; w: number; h: number };
type Side = 'right' | 'below' | 'left' | 'above';
type Open = { target: HTMLElement; note: HTMLElement; pin: boolean };

const NS = 'http://www.w3.org/2000/svg';
const KEY = 'mg-off';
const SIDES: Side[] = ['right', 'below', 'left', 'above'];
// shapes in a 100x40 box, stretched to the target; a few variants each so repeats don't look stamped
const SHAPES: Record<'circle' | 'underline', string[]> = {
  circle: [
    'M9 23C6 9 40 2 63 4C87 6 99 15 95 25C91 36 60 39 35 37C13 35 1 28 6 17C10 9 25 5 42 4',
    'M91 11C79 2 30 1 12 9C0 15 2 30 21 35C43 41 81 38 95 28C102 20 96 10 77 5',
    'M13 30C2 22 6 7 31 4C57 0 93 5 97 17C100 30 69 38 43 37C21 36 7 29 11 17',
  ],
  underline: [
    'M2 35C20 32 41 37 61 34C77 32 89 31 98 32',
    'M3 34C26 36 49 31 71 34C83 35 92 33 97 30',
    'M1 36C31 34 56 35 99 32M6 38C30 37 60 38 84 36',
  ],
};

export const mount = (layer: HTMLElement) => {
  const root = document.documentElement;
  const host = layer.parentElement;
  if (!host) return;
  const phone = matchMedia('(max-width:599px)');
  root.classList.add('mg-ready');

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'mg-svg');
  svg.setAttribute('aria-hidden', 'true');
  layer.prepend(svg);

  let open: Open | null = null;
  let hideTimer = 0;
  let variant = 0;

  const pick = (style: 'circle' | 'underline') => {
    const list = SHAPES[style];
    variant += 1;
    return list[variant % list.length] ?? '';
  };
  const isOff = () => root.classList.contains('mg-off');
  const noteFor = (t: HTMLElement) => document.getElementById(`mg-${t.dataset.note}`);
  const box = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height };
  };

  const ink = (d: string, cls: string, b: Box) => {
    const frame = document.createElementNS(NS, 'svg');
    frame.setAttribute('viewBox', '0 0 100 40');
    frame.setAttribute('preserveAspectRatio', 'none');
    frame.setAttribute('x', String(b.x));
    frame.setAttribute('y', String(b.y));
    frame.setAttribute('width', String(b.w));
    frame.setAttribute('height', String(b.h));
    frame.setAttribute('overflow', 'visible');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', `mg-ink ${cls}`);
    path.setAttribute('pathLength', '1');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    frame.appendChild(path);
    svg.appendChild(frame);
  };

  // every line of nearby text and every image or control, so a note never lands on top of content
  const obstacles = (t: HTMLElement): Array<[Box, number]> => {
    const section = t.closest('section') ?? host;
    const out: Array<[Box, number]> = [];
    const h = host.getBoundingClientRect();
    const add = (r: DOMRect, weight: number) => {
      if (r.width && r.height) out.push([{ x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }, weight]);
    };
    const range = document.createRange();
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!node.nodeValue?.trim() || t.contains(node) || layer.contains(node)) continue;
      if (!parent || parent.closest('.sr,svg,script')) continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) add(r, 1);
    }
    for (const el of $$('img,video,canvas,input,button', section)) {
      if (el === t || el.contains(t) || t.contains(el)) continue;
      add(el.getBoundingClientRect(), 2.5);
    }
    return out;
  };

  const place = (t: HTMLElement, n: HTMLElement) => {
    const T = box(t);
    const pad = 8;
    const nw = n.offsetWidth;
    const nh = n.offsetHeight;
    const pref = (n.dataset.place ?? 'right') as Side;
    const hostLeft = host.getBoundingClientRect().left;
    const minX = Math.max(pad, -hostLeft + pad);
    const maxX = Math.min(host.clientWidth, root.clientWidth - hostLeft) - pad;
    const order = [pref, ...SIDES.filter((k) => k !== pref)];
    const obs = obstacles(t);
    let best: { cost: number; x: number; y: number; gap: number } | null = null;
    order.forEach((side, rank) => {
      for (const gap of [14, 44, 90, 160, 260]) {
        for (const shift of [0, -0.6, 0.6, -1.4, 1.4]) {
          let x: number;
          let y: number;
          if (side === 'right') [x, y] = [T.x + T.w + gap, T.y + T.h / 2 - nh / 2 + shift * nh];
          else if (side === 'left') [x, y] = [T.x - gap - nw, T.y + T.h / 2 - nh / 2 + shift * nh];
          else if (side === 'below') [x, y] = [T.x + T.w / 2 - nw / 3 + (shift * nw) / 2, T.y + T.h + gap];
          else [x, y] = [T.x + T.w / 2 - nw / 3 + (shift * nw) / 2, T.y - gap - nh];
          const clampedX = Math.min(Math.max(x, minX), maxX - nw);
          const moved = Math.abs(clampedX - x);
          x = clampedX;
          const R = { x: x - 4, y: y - 4, w: nw + 8, h: nh + 8 };
          const hitsTarget = !(R.x + R.w <= T.x || T.x + T.w <= R.x || R.y + R.h <= T.y || T.y + T.h <= R.y);
          let cost = rank * 30 + gap * 0.7 + Math.abs(shift) * 24 + moved * 0.5 + (hitsTarget ? 1e6 : 0) + (y < 0 ? 1e5 : 0);
          for (const [a, weight] of obs) {
            const ix = Math.min(R.x + R.w, a.x + a.w) - Math.max(R.x, a.x);
            const iy = Math.min(R.y + R.h, a.y + a.h) - Math.max(R.y, a.y);
            if (ix > 0 && iy > 0) cost += ix * iy * weight * 0.25;
          }
          if (!best || cost < best.cost) best = { cost, x, y, gap };
        }
      }
    });
    const chosen = best as { cost: number; x: number; y: number; gap: number } | null;
    if (!chosen) return null;
    n.style.left = `${Math.round(chosen.x)}px`;
    n.style.top = `${Math.round(chosen.y)}px`;
    const far = chosen.gap > 40 || Math.abs(chosen.y + nh / 2 - (T.y + T.h / 2)) > nh * 1.6;
    return { box: { x: chosen.x, y: chosen.y, w: nw, h: nh }, far };
  };

  // a plain pen line from a far note back to its target
  const leader = (a: Box, b: Box) => {
    const ax = b.x + b.w / 2 < a.x ? a.x - 4 : b.x + b.w / 2 > a.x + a.w ? a.x + a.w + 4 : a.x + a.w / 2;
    const ay = b.y > a.y + a.h ? a.y + a.h + 2 : b.y + b.h < a.y ? a.y - 2 : a.y + a.h / 2;
    const bx = Math.max(b.x - 4, Math.min(ax, b.x + b.w + 4));
    const by = ay < b.y ? b.y - 3 : ay > b.y + b.h ? b.y + b.h + 3 : b.y + b.h / 2;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', `M${ax} ${ay}Q${(ax + bx) / 2 + 10} ${(ay + by) / 2 - 10} ${bx} ${by}`);
    path.setAttribute('class', 'mg-ink mg-lead');
    path.setAttribute('pathLength', '1');
    svg.appendChild(path);
  };

  const hide = () => {
    if (!open) return;
    const { target, note } = open;
    open = null;
    note.classList.remove('is-open');
    target.setAttribute('aria-expanded', 'false');
    layer.classList.remove('is-open');
    svg.replaceChildren();
  };

  const show = (t: HTMLElement) => {
    const n = noteFor(t);
    if (isOff() || !n) return;
    clearTimeout(hideTimer);
    if (open?.target === t) return;
    hide();
    const dock = phone.matches;
    n.classList.toggle('on-film', Boolean(t.closest('.hero')) && !dock);
    n.classList.toggle('is-dock', dock);
    let placed: ReturnType<typeof place> = null;
    if (dock) {
      n.style.left = '';
      n.style.top = '';
    } else {
      n.classList.add('is-measuring');
      placed = place(t, n);
      n.classList.remove('is-measuring');
    }
    svg.replaceChildren();
    const T = box(t);
    const lines = t.getClientRects();
    const hb = host.getBoundingClientRect();
    if (lines.length > 1) {
      // a phrase that wraps: underline each line rather than ring a box around two half-lines
      for (const r of lines) ink(pick('underline'), '', { x: r.left - hb.left - 2, y: r.top - hb.top, w: r.width + 4, h: r.height + 5 });
    } else if (n.dataset.style === 'circle') {
      ink(pick('circle'), '', { x: T.x - 12.6, y: T.y - 7, w: T.w + 25.2, h: T.h + 14 });
    } else {
      ink(pick('underline'), '', { x: T.x - 3, y: T.y, w: T.w + 6, h: T.h + 6 });
    }
    if (placed?.far) leader(placed.box, T);
    layer.classList.toggle('mg-rm', reducedMotion.matches);
    layer.classList.add('is-open');
    n.classList.add('is-open');
    t.setAttribute('aria-expanded', 'true');
    open = { target: t, note: n, pin: false };
  };

  const targets = $$('[data-note]').filter((t) => noteFor(t));
  for (const t of targets) {
    const n = noteFor(t);
    if (!n) continue;
    t.tabIndex = 0;
    t.setAttribute('role', 'button');
    t.classList.add('mg-t');
    t.setAttribute('aria-describedby', n.id);
    t.setAttribute('aria-expanded', 'false');
    t.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') show(t);
    });
    t.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse' || open?.pin) return;
      hideTimer = window.setTimeout(() => {
        if (open?.target === t && !open.pin) hide();
      }, 260);
    });
    t.addEventListener('focus', () => show(t));
    t.addEventListener('blur', () => {
      setTimeout(() => {
        if (open?.target === t && !open.pin && !t.matches(':hover')) hide();
      }, 60);
    });
    t.addEventListener('click', (e) => {
      if (open?.target === t && open.pin) {
        hide();
        return;
      }
      show(t);
      if (open) open.pin = true;
      e.stopPropagation();
    });
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (open?.target === t) hide();
      else show(t);
    });
  }
  for (const n of $$('.mg-n', layer)) {
    n.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    n.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && open?.note === n && !open.pin) hideTimer = window.setTimeout(hide, 260);
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !open) return;
    const t = open.target;
    hide();
    t.focus({ preventScroll: true });
  });
  document.addEventListener('click', (e) => {
    const at = e.target as Node;
    if (open && !open.target.contains(at) && !open.note.contains(at)) hide();
  });
  addEventListener('resize', () => {
    if (!open) return;
    const { target, pin } = open;
    hide();
    show(target);
    if (open) (open as Open).pin = pin;
  });

  // footer switch; the choice is a per-viewer convenience
  const sw = document.getElementById('mg-switch');
  const setOff = (off: boolean) => {
    root.classList.toggle('mg-off', off);
    if (off) hide();
    sw?.setAttribute('aria-pressed', String(!off));
    for (const t of targets) {
      if (off) {
        t.removeAttribute('tabindex');
        t.removeAttribute('role');
      } else {
        t.tabIndex = 0;
        t.setAttribute('role', 'button');
      }
    }
  };
  try {
    if (localStorage.getItem(KEY) === '1') setOff(true);
  } catch {
    // storage can be blocked; the switch still works for this page view
  }
  sw?.addEventListener('click', () => {
    const off = !isOff();
    setOff(off);
    try {
      localStorage.setItem(KEY, off ? '1' : '0');
    } catch {
      // see above
    }
  });
};
