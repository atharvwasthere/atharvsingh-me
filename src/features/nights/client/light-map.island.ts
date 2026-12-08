import { $, $$, reducedMotion } from '@/shared/dom';
import type { Lights } from '@/content/schema';
import { when } from '@/features/photos/lib/when';

type Rect = { x: number; y: number; w: number; h: number };
type Mode = 'stack' | 'apart';

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// The night nearest the visitor's hour (±60 min, round the clock), and the next one after it.
const visitorsHour = (lights: Lights, now: number) => {
  let near = -1;
  let nearBy = Infinity;
  let next = -1;
  let nextIn = Infinity;
  lights.forEach((p, i) => {
    const t = p.date.match(/ (\d\d):(\d\d)/);
    if (!t) return;
    const m = Number(t[1]) * 60 + Number(t[2]);
    const d = Math.min(Math.abs(m - now), 1440 - Math.abs(m - now));
    if (d < nearBy) [near, nearBy] = [i, d];
    const ahead = (m - now + 1440) % 1440;
    if (ahead > 0 && ahead < nextIn) [next, nextIn] = [i, ahead];
  });
  return { near: nearBy <= 60 ? near : -1, next };
};

// The canvas is decorative; the thumbnail buttons are the accessible path.
export const mount = async (root: HTMLElement) => {
  const field = $('#lt-field', root);
  const canvas = $<HTMLCanvasElement>('#lt-cv', root);
  const frame = $<HTMLImageElement>('#lt-ph', root);
  const cap = $('#lt-cap', root);
  const now = $('#lt-now', root);
  const ctx = canvas?.getContext('2d');
  if (!field || !canvas || !frame || !cap || !now || !ctx) return;
  const lights: Lights = (await import('@/content/data/lights.json')).default as Lights;
  const buttons = $$<HTMLButtonElement>('#lt-th button', root);

  const d = new Date();
  const minutes = d.getHours() * 60 + d.getMinutes();
  const hour = visitorsHour(lights, minutes);
  const match = lights[hour.near];
  const next = lights[hour.next];
  now.textContent =
    `It’s ${clock(minutes)} for you. ` +
    (match
      ? `This one is from ${when(match.date)} · ${match.date.slice(11, 16)}.`
      : `Nothing at this hour. The next light is at ${next ? next.date.slice(11, 16) : 'dusk'}.`);

  let W = 0;
  let H = 0;
  let dpr = 1;
  let mode: Mode = 'stack';
  let t = 1;
  let from: Rect[] | null = null;
  let rects: Rect[] = [];
  let hot = -1;
  let pinned = -1;
  let raf = 0;

  const layout = (m: Mode): Rect[] => {
    const cols = m === 'stack' ? 1 : 6;
    const rows = m === 'stack' ? 1 : Math.ceil(lights.length / cols);
    const pad = m === 'stack' ? 20 : 6;
    const cw = W / cols;
    const ch = H / rows;
    return lights.map((p, i) => {
      const c = m === 'stack' ? 0 : i % cols;
      const r = m === 'stack' ? 0 : Math.floor(i / cols);
      const bw = cw - pad * 2;
      const bh = ch - pad * 2;
      let w = bw;
      let h = w / p.ar;
      if (h > bh) {
        h = bh;
        w = h * p.ar;
      }
      return { x: c * cw + (cw - w) / 2, y: r * ch + (ch - h) / 2, w, h };
    });
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const k = ease(t);
    const scale = Math.max(0.7, Math.min(W, H) / 520) * (mode === 'apart' ? 0.6 : 1);
    lights.forEach((p, i) => {
      const a = rects[i];
      if (!a) return;
      const b = from?.[i] ?? a;
      const x0 = b.x + (a.x - b.x) * k;
      const y0 = b.y + (a.y - b.y) * k;
      const w = b.w + (a.w - b.w) * k;
      const h = b.h + (a.h - b.h) * k;
      const lit = hot < 0 || hot === i;
      for (const [px, py, size, colour] of p.pts) {
        const X = x0 + px * w;
        const Y = y0 + py * h;
        const r = (0.8 + Math.sqrt(size) * 0.7) * scale;
        ctx.fillStyle = colour;
        ctx.globalAlpha = lit ? 0.16 : 0.03;
        ctx.beginPath();
        ctx.arc(X, Y, r * 3.2, 0, 6.2832);
        ctx.fill();
        ctx.globalAlpha = lit ? 0.95 : 0.14;
        ctx.beginPath();
        ctx.arc(X, Y, r, 0, 6.2832);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  // With nothing pinned, "All nights" shows the visitor's-hour night.
  const rest = () => (pinned >= 0 ? pinned : mode === 'stack' ? hour.near : -1);

  const pin = (i: number) => {
    pinned = i;
    buttons.forEach((b, j) => {
      b.classList.toggle('on', j === i);
      b.setAttribute('aria-pressed', String(j === i));
    });
  };

  const focus = (i: number) => {
    hot = i;
    const p = lights[i];
    const r = rects[i];
    if (!p || !r) {
      frame.classList.remove('on');
      cap.textContent = '';
      draw();
      return;
    }
    const thumb = buttons[i]?.querySelector('img');
    if (thumb && frame.dataset.i !== String(i)) {
      frame.dataset.i = String(i);
      frame.sizes = `${Math.ceil(r.w)}px`;
      frame.srcset = thumb.srcset;
      frame.src = thumb.src;
    }
    frame.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
    frame.classList.add('on');
    cap.textContent = `${when(p.date)} · ${p.pts.length} lights`;
    draw();
  };

  const setMode = (m: Mode) => {
    from = rects;
    mode = m;
    rects = layout(m);
    focus(rest());
    cancelAnimationFrame(raf);
    if (reducedMotion.matches) {
      t = 1;
      from = null;
      draw();
      return;
    }
    t = 0;
    const start = performance.now();
    const step = (now: number) => {
      t = Math.min(1, (now - start) / 720);
      draw();
      if (t < 1) raf = requestAnimationFrame(step);
      else from = null;
    };
    raf = requestAnimationFrame(step);
  };

  const size = () => {
    const b = field.getBoundingClientRect();
    W = b.width;
    H = b.height;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    rects = layout(mode);
    focus(hot);
  };

  const list = $('#lt-th', root);
  list?.addEventListener('pointerover', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (b && e.pointerType === 'mouse') focus(Number(b.dataset.i));
  });
  list?.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') focus(rest());
  });
  list?.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const k = Number(b.dataset.i);
    pin(pinned === k ? -1 : k);
    focus(rest());
  });
  list?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && pinned >= 0) {
      pin(-1);
      focus(rest());
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = canvas.getBoundingClientRect();
    const x = e.clientX - b.left;
    const y = e.clientY - b.top;
    let best = -1;
    let bestDistance = 576;
    lights.forEach((p, i) => {
      const r = rects[i];
      if (!r) return;
      for (const [px, py] of p.pts) {
        const dx = r.x + px * r.w - x;
        const dy = r.y + py * r.h - y;
        const d = dx * dx + dy * dy;
        if (d < bestDistance) {
          bestDistance = d;
          best = i;
        }
      }
    });
    if (best !== hot) focus(best < 0 ? rest() : best);
  });
  canvas.addEventListener('pointerleave', () => focus(rest()));
  for (const radio of $$<HTMLInputElement>('input[name=ltm]', root)) {
    radio.addEventListener('change', () => {
      pin(-1);
      setMode(radio.value as Mode);
    });
  }
  new ResizeObserver(size).observe(field);
  size();
  focus(rest());
};
