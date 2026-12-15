import { $, $$, saveData } from '@/shared/dom';

type Card = { el: HTMLElement; m: number; k: number; d: number; ar: number; w: number; h: number; sp: number; s: number; x: number; rot: number };

const D0 = 300; // the day starts at 05:00
const rel = (m: number) => (((m - D0) % 1440) + 1440) % 1440;
const SKY: [number, string][] = [
  [0, '#0B0A0C'], [270, '#101120'], [330, '#45405A'], [380, '#CDBFC0'], [440, '#EDE3D8'], [560, '#F4EFE6'], [900, '#F2ECE1'],
  [1010, '#EAD6B8'], [1075, '#D7A06F'], [1130, '#7A5260'], [1190, '#2B2436'], [1250, '#0F0E15'], [1440, '#0B0A0C'],
];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const sky = (m: number) => {
  const i = Math.max(1, SKY.findIndex(([at]) => m <= at));
  const [a, A] = SKY[i - 1]!, [b, B] = SKY[i]!;
  const t = (m - a) / (b - a), p = hex(A), q = hex(B);
  return p.map((v, j) => Math.round(v + (q[j]! - v) * t));
};
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const K = 9; // photos in the opening stack
const CAP = 22; // caption height under each photo
const PAD = 14;

const playFooterClip = (end: HTMLElement) => {
  const video = $<HTMLVideoElement>('video', end);
  if (!video?.dataset.src || saveData()) return;
  new IntersectionObserver(([e]) => {
    if (!e?.isIntersecting) return void video.pause();
    if (!video.src) {
      video.src = video.dataset.src!;
      video.addEventListener('playing', () => video.classList.add('on'), { once: true });
    }
    void video.play().catch(() => {});
  }).observe(end);
};

export const mount = (root: HTMLElement) => {
  if (!document.documentElement.classList.contains('pd-live')) return;
  const track = $('.pd-track', root)!, stage = $('.pd-stage', root)!;
  const phL = $('.pd-ph-l', root)!, phR = $('.pd-ph-r', root)!, hint = $('.pd-hint', root)!;
  playFooterClip($('.pd-end', root)!);

  // a new order every visit: shuffled inside each hour, the day keeps its shape
  const C: Card[] = $$('.pd-c', root)
    .map((el) => {
      const img = $<HTMLImageElement>('img', el)!, m = Number(el.dataset.m);
      return { el, m, k: Math.floor(rel(m) / 60) + Math.random(), d: Math.random(), ar: Number(img.getAttribute('width')) / Number(img.getAttribute('height')), w: 0, h: 0, sp: 1, s: 0, x: 0, rot: (Math.random() - 0.5) * 10 };
    })
    .sort((a, b) => a.k - b.k);

  const L = { W: 0, H: 0, intro: 0, gap: 0 };
  // the slot draws replay from one seed per visit, so a resize re-lays the same day instead of a new one
  const seed = (Math.random() * 2 ** 32) >>> 0;
  const prng = (a: number) => () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // centre of card c at scroll s inside the field
  const centre = (c: Card, s: number) => L.H / 2 + (c.s - s) * c.sp;
  const reach = (c: Card) => (L.H + c.h + CAP) / 2 + 40;
  // does card c, at its size, ever share rows of the screen with o while both are on screen?
  const meets = (c: Card, o: Card) => {
    const lo = Math.max(0, c.s - reach(c) / c.sp), hi = c.s + reach(c) / c.sp, need = (c.h + o.h) / 2 + CAP + PAD;
    for (let n = 0; n <= 32; n++) {
      const s = lo + ((hi - lo) * n) / 32, oc = centre(o, s);
      if (Math.abs(oc - L.H / 2) < reach(o) && Math.abs(centre(c, s) - oc) < need) return true;
    }
    return false;
  };

  const layout = () => {
    const W = stage.clientWidth, H = stage.clientHeight, phone = W < 700;
    Object.assign(L, { W, H, intro: H * 1.7, gap: H * (phone ? 0.34 : 0.27) });
    track.style.height = `${L.intro + L.gap * (C.length - 1) + H * 1.1}px`;
    const rail = W * (phone ? 0.04 : 0.03) + 10;
    const width = (d: number) => (phone ? W * (0.36 + 0.24 * d) : Math.min(W * (0.1 + 0.11 * d), 360));
    C.forEach((c, i) => {
      const rand = prng(seed + i);
      // size (and with it speed) and then the slot move away from the drawn ones only until a gap opens beside every
      // photo this one will meet on screen; shrinking is the last resort. No two photos ever overlap.
      const sizes = Array.from({ length: 11 }, (_, n) => n / 10).sort((a, b) => Math.abs(a - c.d) - Math.abs(b - c.d));
      const tries = [0, 0.25, -0.25, 0.45, -0.45].flatMap((nudge) =>
        [c.d, ...sizes].flatMap((d) => [1, 0.85].map((f): [number, number, number] => [d, width(d) * f, nudge])),
      );
      tries.push(...[0.75, 0.65, 0.55, 0.45, 0.35].map((f): [number, number, number] => [0, width(0) * f, 0]));
      for (const [n, [d, w, nudge]] of tries.entries()) {
        c.s = (i + (i ? nudge : 0)) * L.gap;
        c.sp = 0.72 + 0.56 * d;
        c.w = w;
        c.h = w / c.ar;
        if (c.h > H * 0.55) [c.h, c.w] = [H * 0.55, H * 0.55 * c.ar];
        const near = C.slice(Math.max(0, i - 14), i).filter((o) => meets(c, o));
        const blocked = near.map((o): [number, number] => [o.x - PAD - c.w, o.x + o.w + PAD]).sort((a, b) => a[0] - b[0]);
        const free: [number, number][] = [];
        let from = rail;
        for (const [a, b] of blocked) {
          if (a > from) free.push([from, Math.min(a, W - rail - c.w)]);
          from = Math.max(from, b);
        }
        if (from < W - rail - c.w) free.push([from, W - rail - c.w]);
        const open = free.filter(([a, b]) => b >= a);
        if (open.length || n === tries.length - 1) {
          let best = rail, bestD = -1;
          for (let t = 0; t < 10 && open.length; t++) {
            const [a, b] = open[Math.floor(rand() * open.length)]!, x = a + rand() * (b - a);
            const dmin = Math.min(1e9, ...near.concat(C.slice(Math.max(0, i - 3), i)).map((o) => Math.abs(x + c.w / 2 - o.x - o.w / 2)));
            if (dmin > bestD) [bestD, best] = [dmin, x];
          }
          c.x = best;
          break;
        }
      }
      c.el.style.width = `${c.w}px`;
      c.el.style.zIndex = String(3 + Math.round(((c.sp - 0.72) / 0.56) * 10));
    });
  };

  let dark: boolean | null = null, captions = false;
  const frame = () => {
    raf = 0;
    const t = -track.getBoundingClientRect().top, { W, H, intro, gap } = L, cx = W / 2, cy = H / 2;
    const a = clamp(t / intro, 0, 1), pop = clamp(a / 0.38, 0, 1), burst = ease(clamp((a - 0.38) / 0.62, 0, 1));
    const s = Math.max(0, t - intro), field = t >= intro;

    // the opening stack: thumbnails of one height cascading down-right, centred on the cards already in,
    // and the phrase parts by exactly the stack's size (side by side on wide screens, above and below on phones)
    const phone = W < 700, th = Math.min(170, Math.max(96, H * (phone ? 0.12 : 0.15))), dx = phone ? 10 : 14, dy = phone ? 8 : 10;
    const n = Math.min(pop * K, K, C.length), mid = (Math.max(1, Math.ceil(n)) - 1) / 2;
    let ex = 0, ey = 0;
    for (let i = 0; i < n; i++) {
      ex = Math.max(ex, Math.abs((i - mid) * dx) + (C[i]!.w * th) / C[i]!.h / 2);
      ey = Math.max(ey, Math.abs((i - mid) * dy) + th / 2);
    }
    const gutter = Math.max(16, th * 0.18), grow = 1 + burst * 0.6;
    if (phone) {
      const v = (ey + gutter) * grow;
      phL.style.cssText = phR.style.cssText = 'left:50%;right:auto';
      phL.style.transform = `translate(-50%,calc(-100% - ${v}px))`;
      phR.style.transform = `translate(-50%,${v}px)`;
    } else {
      const spread = (ex + gutter) * grow;
      phL.style.transform = `translate(${-spread}px,-50%)`;
      phR.style.transform = `translate(${spread}px,-50%)`;
    }
    phL.style.opacity = phR.style.opacity = String(1 - burst);
    hint.style.opacity = String(clamp(1 - pop * 2, 0, 1));

    // the hour: between the two photos nearest the middle of the screen
    const idx = clamp(s / gap, 0, C.length - 1), i0 = Math.floor(idx), i1 = Math.min(C.length - 1, i0 + 1);
    const k0 = rel(C[i0]!.m), k1 = Math.max(k0, rel(C[i1]!.m));
    const mk = field ? k0 + (k1 - k0) * (idx - i0) : rel(C[0]!.m) * burst + (1 - burst) * 60, m = (mk + D0) % 1440;
    const col = sky(m), [r, g, b] = col as [number, number, number], isDark = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
    stage.style.backgroundColor = `rgb(${col.join(',')})`;
    if (isDark !== dark) root.classList.toggle('pd-dark', (dark = isDark));
    if (burst >= 1 !== captions) stage.classList.toggle('pd-on', (captions = burst >= 1));

    C.forEach((c, i) => {
      const fx = c.x, fy = centre(c, s) - c.h / 2;
      let x = fx, y = fy, rot = c.rot * 0.15, op = 1, sc = 1;
      if (!field || burst < 1) {
        const stack = i < K, sx = cx - c.w / 2 + (i - mid) * dx, sy = cy - c.h / 2 + (i - mid) * dy, fy0 = centre(c, 0) - c.h / 2;
        const appear = stack ? clamp(pop * K - i, 0, 1) : burst, small = th / c.h;
        x = sx + (fx - sx) * burst;
        y = sy + (fy0 - sy) * burst;
        rot = c.rot * 0.15 * burst;
        op = stack ? appear : burst;
        sc = stack ? small * (0.9 + 0.1 * appear) * (1 - burst) + burst : 1;
      }
      const show = y < H + 40 && y + c.h > -80 && op > 0.01;
      // cards a screen away still move, so lazy images start loading before they arrive
      if (show || (y < H * 2 && y + c.h > -H)) c.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      c.el.style.visibility = show ? 'visible' : 'hidden';
      if (show) c.el.style.opacity = op.toFixed(3);
    });
  };

  let raf = 0, size = '';
  const tick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const resize = () => {
    // phone toolbars resize the window on scroll; the stage (100svh) does not, so only a real change re-lays the day
    const now = `${stage.clientWidth}x${stage.clientHeight}`;
    if (now === size) return;
    size = now;
    layout();
    tick();
  };
  resize();
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', resize);
};
