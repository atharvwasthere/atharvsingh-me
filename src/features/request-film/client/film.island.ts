import { reducedMotion } from '@/shared/dom';
import { loadTimings, type LoadTimings } from '@/shared/timing';
import TL from '../timeline.json';

/** Where the hero note's number sits, in viewport px: [x, y, w, h], the note text's [x, w], its font size. */
interface At {
  ms: [number, number, number, number];
  t: [number, number];
  fs: string;
}
type Input = LoadTimings & { at?: At | null };
type Row = { el: HTMLElement; lab: HTMLElement; val: HTMLElement; key: string | null; t: number; start: number; dur: number; label: string };

const KEYS = ['pre', 'dns', 'tcp', 'tls', 'wait', 'dl', 'paint'] as const;
const ZERO: Record<string, string> = { dns: 'cached', tcp: 'already open', tls: 'already open' };
// Cloudflare data centres by the airport code ending cf-ray; anything else just says "first byte"
const POPS = Object.fromEntries(
  'MAA:chennai,BOM:mumbai,DEL:delhi,CCU:kolkata,HYD:hyderabad,BLR:bengaluru,AMD:ahmedabad,COK:kochi,NAG:nagpur,BBI:bhubaneswar,PAT:patna,IXC:chandigarh,SIN:singapore,HKG:hong kong,NRT:tokyo,HND:tokyo,ITM:osaka,ICN:seoul,SYD:sydney,MEL:melbourne,AKL:auckland,DXB:dubai,FJR:fujairah,FRA:frankfurt,LHR:london,LCY:london,AMS:amsterdam,CDG:paris,MAD:madrid,MXP:milan,ARN:stockholm,CPH:copenhagen,DUB:dublin,IAD:washington,EWR:newark,JFK:new york,LGA:new york,BOS:boston,ORD:chicago,DFW:dallas,ATL:atlanta,MIA:miami,LAX:los angeles,SJC:san jose,SEA:seattle,YYZ:toronto,YVR:vancouver,GRU:são paulo,JNB:johannesburg'
    .split(',')
    .map((p) => p.split(':')),
) as Record<string, string>;
const ARROW = 0.32; // hero.css draws the note's arrow for 320 ms before its text writes in

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ramp = (t: number, a: number, d: number) => clamp((t - a) / d);
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const blink = (t: number) => Math.floor(t * 2.2) % 2 === 0;
const chars = (t: number, t0: number, cps: number, len: number) => Math.floor(clamp((t - t0) * cps, 0, len));
// CSS cubic-bezier(a,b,c,d), solved for x by bisection
const bezier = ([a = 0, b = 0, c = 1, d = 1]: number[]) => {
  const B = (p: number, q: number, s: number) => 3 * p * (1 - s) ** 2 * s + 3 * q * (1 - s) * s * s + s ** 3;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (B(a, c, m) < x) lo = m;
      else hi = m;
    }
    return B(b, d, (lo + hi) / 2);
  };
};
const flightEase = bezier(TL.landing.flight.ease);
const wipeEase = bezier([0.65, 0, 0.35, 1]);

// the first n characters of s; the span [a,b) marked (the amber number, or a quiet note); the rest invisible so
// the line keeps its width
const typed = (s: string, n: number, caret: boolean, a = 0, b = 0, mark = 'n') => {
  const part = (i: number, j: number) => {
    const x = clamp(a, i, j);
    const y = clamp(b, i, j);
    return s.slice(i, x) + (x < y ? `<b class="${mark}">${s.slice(x, y)}</b>` : '') + s.slice(y, j);
  };
  return `${part(0, n)}<i class="c${caret ? ' on' : ''}"></i><span class="g">${part(n, s.length)}</span>`;
};

// largest-remainder rounding, so the printed rows add up exactly to the printed total
const rounded = (P: LoadTimings) => {
  const raw = KEYS.map((k) => P[k]);
  const out = raw.map((v) => Math.floor(v));
  let left = Math.round(P.total) - out.reduce((s, v) => s + v, 0);
  const order = raw.map((_, i) => i).sort((i, j) => raw[j]! - out[j]! - (raw[i]! - out[i]!));
  // never more than one ms per row: a gap bigger than that means the input doesn't add up, so leave it plain
  if (left <= KEYS.length) for (const i of order) if (left-- > 0) out[i]!++;
  return Object.fromEntries([...KEYS.map((k, i) => [k, out[i]!]), ['total', Math.round(P.total)]]) as Record<string, number>;
};

const fromHash = (): Input | null => {
  try {
    const h = JSON.parse(decodeURIComponent(location.hash.slice(1))) as Partial<Input>;
    const num = (v: unknown) => Math.max(0, Number(v) || 0);
    return { ...(Object.fromEntries([...KEYS, 'total', 'bytes'].map((k) => [k, num(h[k as keyof Input])])) as Omit<LoadTimings, 'bg'>), bg: h.bg === true, at: h.at ?? null };
  } catch {
    return null;
  }
};

const run = (root: HTMLElement, P: Input) => {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const video = q<HTMLVideoElement>('video');
  const open = q('#open');
  const stage = q('#stage');
  const lab = q('#lab');
  const cardBox = q('#card');
  const cardP = q('#card p');
  const home = q('#card a');
  const url = q('#url');
  const enterFlash = q('#addr .k i');
  const log = q('#log');
  const ctl = q('#ctl');
  const tx = q('#tx');
  const snd = q('#snd');
  const pp = q('#pp');
  const skip = q('#skip');
  const play = q('#play');
  const fly = document.getElementById('fly')!;
  const fs = fly.firstElementChild as HTMLElement;
  const fh = fly.lastElementChild as HTMLElement;
  const caps = [...q('#cap').children] as HTMLElement[];
  const phrases = TL.beats.flatMap((b) => b.phrases);
  const embedded = parent !== window;
  const R = rounded(P);
  const total = String(R.total);
  const L0 = TL.landing.t;
  const NW = TL.landing.noteWrite;
  const wipeAt = L0 + NW.start + ARROW;
  const doneAt = wipeAt + NW.dur + 0.1;
  let pop = '';
  let at: At | null | undefined; // the hero's fresh answer; undefined until it replies
  let land: At | null = null; // frozen at the landing
  let from: { x: number; y: number; px: number } | null = null;
  const sent = new Set<string>();
  const cache = new Map<Element, string>();
  const html = (el: Element, s: string) => {
    if (cache.get(el) !== s) {
      el.innerHTML = s;
      cache.set(el, s);
    }
  };
  const post = (type: string, extra = {}) => {
    if (sent.has(type)) return;
    sent.add(type);
    parent.postMessage({ type: `request-film:${type}`, ...extra }, location.origin);
  };
  // a template with {total} filled, and where the number sits in it
  const fill = (s: string) => [s.replace('{total}', total), s.indexOf('{total}'), s.indexOf('{total}') + total.length] as const;
  const lines = [
    { el: q('.l1'), s: fill(TL.opener.line1.text), L: TL.opener.line1, till: TL.opener.line2.t },
    { el: q('.l2'), s: fill(TL.opener.line2.text), L: TL.opener.line2, till: TL.opener.out },
  ];
  const card = fill(TL.card.text);

  void fetch('/', { method: 'HEAD', cache: 'no-store' })
    .then((r) => {
      const city = POPS[/-([A-Z]{3})$/.exec(r.headers.get('cf-ray') ?? '')?.[1] ?? ''];
      if (city) pop = `cloudflare, ${city}`;
    })
    .catch(() => undefined);
  void document.fonts.load('28px "Nanum Pen Script"');

  // the log: a "before the network" row only when that time is big enough to matter, then the timeline's rows
  const A = TL.address;
  const defs = [...(P.pre >= 5 ? [{ key: 'pre', label: 'before the network', t: A.enter + 0.15, valueAt: A.enter + 0.6 }] : []), ...TL.log];
  const rows: Row[] = defs.map((d) => {
    const el = document.createElement('div');
    el.className = d.key === 'total' ? 'row total' : 'row';
    el.innerHTML = '<span></span><span class="v"></span>';
    log.append(el);
    const dur = ('countUp' in d && d.countUp) || 0.25;
    const label = d.label.replace('{kb}', String(Math.round(P.bytes / 1024)));
    return { el, lab: el.firstElementChild as HTMLElement, val: el.lastElementChild as HTMLElement, key: d.key, t: d.t, start: d.valueAt === null ? Infinity : d.valueAt - dur, dur, label };
  });
  const bgNote = document.createElement('p');
  bgNote.id = 'bgnote';
  bgNote.textContent = 'you opened this in a background tab, so it stops at document ready';
  if (P.bg) log.append(bgNote);
  const totalRow = rows[rows.length - 1]!;

  const render = (t: number) => {
    // opener
    for (const { el, s, L, till } of lines) {
      const n = chars(t, L.t, L.cps, s[0].length);
      const typing = t >= L.t && n < s[0].length;
      html(el, typed(s[0], n, t >= L.t && t < TL.opener.out && (typing || (t < till && blink(t))), s[1], s[2]));
    }
    const oo = 1 - ease(ramp(t, TL.opener.out, 0.45));
    open.style.opacity = String(oo);
    open.style.transform = `translateY(${-24 * (1 - oo)}px)`;

    // stage
    const sIn = ease(ramp(t, TL.stageIn, 0.5));
    stage.style.opacity = String(sIn * (1 - ease(ramp(t, TL.card.stageOutAt, 0.45))));
    stage.style.transform = `scale(${0.985 + 0.015 * sIn})`;
    const beat = TL.beats.findLast((b) => t >= b.plateIn) ?? TL.beats[0]!;
    if (lab.textContent !== beat.label) lab.textContent = beat.label;

    // the caption: the phrase being spoken, each word fading in as it's said
    phrases.forEach((p, i) => {
      const on = t >= p.in && t < p.out;
      const el = caps[i]!;
      if (el.hidden === on) el.hidden = !on;
      if (!on) return;
      const out = 1 - ramp(t, p.out - 0.08, 0.08);
      p.words.forEach((w, j) => ((el.children[j] as HTMLElement).style.opacity = String(ramp(t, w.t - 0.04, 0.09) * out)));
    });

    // the address bar
    const n = chars(t, A.t, 1000 / A.msPerChar, A.text.length);
    html(url, typed(A.text, n, t >= A.t - 0.6 && t < A.enter + 0.4 && (n < A.text.length || blink(t))));
    const ep = ramp(t, A.enter, 0.08) * (1 - ramp(t, A.enter + 0.35, 0.3));
    enterFlash.style.opacity = String(ep > 0 ? 0.4 + 0.6 * ep : 0);

    // the log
    const last = rows.findLast((r) => t >= r.t);
    for (const r of rows) {
      const on = t >= r.t;
      r.el.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      const label = r.label.replace(' · {pop}', pop && ` · ${pop}`);
      const k = chars(t, r.t, 40, label.length);
      const counting = t >= r.start;
      const note = label.indexOf(' · ');
      html(r.lab, typed(label, k, k < label.length || (r === last && !counting && blink(t)), note < 0 ? 0 : note, note < 0 ? 0 : label.length, 'z'));
      const v = r.key ? (R[r.key] ?? 0) : 0;
      const zero = v === 0 && ZERO[r.key ?? ''] ? `<b class="z"> · ${ZERO[r.key!]}</b>` : '';
      html(r.val, counting ? `${Math.round(v * ease(ramp(t, r.start, r.dur)))}<em>ms</em>${zero}` : '');
    }
    bgNote.style.opacity = String(t >= totalRow.start + totalRow.dur ? 1 : 0);

    // the end card
    const flying = !!land && t >= L0;
    const cn = chars(t, TL.card.typeAt, TL.card.cps, card[0].length);
    html(cardP, t >= TL.card.t ? typed(card[0], cn, t < L0 && (cn < card[0].length || blink(t)), card[1], card[2]) : '');
    home.classList.toggle('on', cn === card[0].length);
    cardBox.style.opacity = String(flying ? 1 - ease(ramp(t, L0 + 0.05, 0.35)) : 1);
    ctl.classList.toggle('gone', t >= L0 && embedded);
    if (!flying || !land) {
      fly.hidden = true;
      return;
    }

    // the landing: the number arcs into the note, serif to hand, while the dark opens around it
    const num = cardP.querySelector<HTMLElement>('.n');
    if (!from && num) {
      const r = num.getBoundingClientRect();
      from = { x: r.x, y: r.y, px: parseFloat(getComputedStyle(num).fontSize) };
      fs.textContent = fh.textContent = total;
      fs.style.fontSize = `${from.px}px`;
      fh.style.fontSize = land.fs;
    }
    if (!from) return;
    if (num) num.style.visibility = 'hidden';
    fly.hidden = false;
    const F = TL.landing.flight;
    const [bx, by, bw, bh] = land.ms;
    const to = parseFloat(land.fs);
    const p = flightEase(ramp(t, L0, F.dur));
    const cx = (from.x + bx) / 2 + 60;
    const cy = Math.min(from.y, by) - F.arcLift;
    const x = (1 - p) ** 2 * from.x + 2 * (1 - p) * p * cx + p * p * bx;
    const y = (1 - p) ** 2 * from.y + 2 * (1 - p) * p * cy + p * p * by;
    const m = ramp(p, F.fontSwapAt[0]!, F.fontSwapAt[1]! - F.fontSwapAt[0]!);
    // the note text writes in under the number; the flown copy goes once the pen has passed it
    const narrow = matchMedia('(max-width:900px)').matches;
    const passed = narrow ? t >= wipeAt + 0.15 : land.t[0] + wipeEase(ramp(t, wipeAt, NW.dur)) * land.t[1] >= bx + bw;
    fs.style.transform = `translate(${x}px,${y}px) scale(${1 - (1 - to / from.px) * p})`;
    fs.style.opacity = String(1 - m);
    fh.style.transform = `translate(${x}px,${y}px) scale(${((from.px / to) * (1 - p) + p) * (0.75 + 0.25 * p)})`;
    fh.style.opacity = String(passed ? 0 : m);
    const I = TL.landing.iris;
    if (t < L0 + I.start) return;
    const rad = ease(ramp(t, L0 + I.start, I.dur)) * Math.hypot(innerWidth, innerHeight) * 1.05;
    const mask = `radial-gradient(circle at ${bx + bw / 2}px ${by + bh / 2}px,transparent ${Math.max(0, rad - I.softEdgePx)}px,#000 ${rad}px)`;
    root.style.setProperty('mask-image', mask);
    root.style.setProperty('-webkit-mask-image', mask);
  };

  const close = (openNote = false) => {
    video.pause();
    if (embedded) post('close', { open: openNote });
  };
  // one-time hand-offs to the hero, keyed off the film clock
  const tick = (t: number) => {
    if (!embedded) return t < L0 + 0.5;
    if (t >= L0 - 0.5) post('where');
    if (t < L0) return true;
    if (!sent.has('land-start')) {
      sent.add('land-start');
      land = reducedMotion.matches ? null : at === undefined ? (P.at ?? null) : at;
      // reduced motion opens the note without the flight; a note out of view just gets the plain close
      if (!land) close(reducedMotion.matches);
    }
    if (!land) return false;
    if (t >= L0 + NW.start) post('land');
    if (t < doneAt) return true;
    post('done');
    return false;
  };

  let ended = 0;
  let endT = 0;
  let pending = false;
  let vfc = 0;
  const now = () => (ended ? endT + (performance.now() - ended) / 1000 : video.currentTime);
  const frame = () => {
    pending = false;
    vfc = 0;
    const t = now();
    render(t);
    if (tick(t) && (ended || !video.paused)) schedule();
  };
  // video frames while it plays; once it pauses, seeks or ends no frame may come, so a waiting one is swapped for a paint
  const schedule = (swap?: unknown) => {
    if (swap && vfc) {
      video.cancelVideoFrameCallback(vfc);
      vfc = 0;
      pending = false;
    }
    if (pending) return;
    pending = true;
    if (!ended && !video.paused && 'requestVideoFrameCallback' in video) vfc = video.requestVideoFrameCallback(frame);
    else requestAnimationFrame(frame);
  };
  video.addEventListener('play', () => schedule());
  video.addEventListener('pause', () => {
    pp.textContent = 'play';
    schedule(true);
  });
  video.addEventListener('playing', () => (pp.textContent = 'pause'));
  video.addEventListener('seeked', schedule);
  video.addEventListener('ended', () => {
    endT = video.currentTime;
    ended = performance.now();
    schedule(true);
  });
  addEventListener('message', (e) => {
    const d = e.data as { type?: string; at?: At | null };
    if (e.origin === location.origin && d?.type === 'request-film:here') at = d.at ?? null;
  });

  // the film's final state, paused: every row filled, the total, the transcript where the picture was, a way to play
  const plate = q('#plate');
  const words = tx.querySelector('ol')!;
  const still = () => {
    const t = TL.card.stageOutAt - 0.02;
    video.currentTime = t;
    render(t);
    plate.classList.add('tx');
    plate.append(words);
    tx.hidden = true;
    play.hidden = false;
    pp.hidden = true;
  };
  const toggle = () => {
    // the still (reduced motion, or autoplay refused) starts only from its own play button
    if (ended || !play.hidden) return;
    if (video.paused) void video.play();
    else video.pause();
  };
  const start = async () => {
    video.muted = false;
    try {
      await video.play();
    } catch {
      video.muted = true;
      snd.hidden = false;
      await video.play().catch(still);
    }
  };

  home.hidden = embedded;
  pp.addEventListener('click', toggle);
  snd.addEventListener('click', () => {
    video.muted = false;
    snd.hidden = true;
  });
  skip.addEventListener('click', () => (embedded ? close() : (video.currentTime = TL.card.t)));
  play.addEventListener('click', () => {
    plate.classList.remove('tx');
    tx.append(words);
    tx.hidden = false;
    play.hidden = true;
    pp.hidden = false;
    snd.hidden = true;
    video.currentTime = 0;
    void start();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && embedded) close();
    else if (e.key === ' ' && !(e.target as Element).closest('button,summary,a')) {
      e.preventDefault();
      toggle();
    }
  });

  render(0);
  if (reducedMotion.matches) still();
  else void Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(start);
};

export const mount = (root: HTMLElement) => {
  const hash = location.hash.length > 1 ? fromHash() : null;
  if (hash) return run(root, hash);
  // opened directly: this page's own visit, measured once it has painted
  const go = () => setTimeout(() => run(root, loadTimings()), 0);
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
};
