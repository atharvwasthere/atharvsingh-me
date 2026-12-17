import { $, $$, reducedMotion, saveData } from '@/shared/dom';
import { loadTimings } from '@/shared/timing';

const TYPES = [
  ['webm', 'video/webm'],
  ['mp4', 'video/mp4'],
] as const;

const personas = (hero: HTMLElement) => {
  const row = $('.who-row', hero);
  for (const input of $$<HTMLInputElement>('.who input', hero)) {
    input.addEventListener('change', () => {
      const url = new URL(location.href);
      url.searchParams.set('for', input.value);
      history.replaceState(null, '', url);
    });
    // slide only the persona row; the browser refocuses this input when the tab comes back, so never scroll the page
    input.addEventListener('focus', () => {
      const label = input.closest('label');
      if (!row || !label) return;
      const r = label.getBoundingClientRect();
      const c = row.getBoundingClientRect();
      if (r.left < c.left) row.scrollLeft += r.left - c.left;
      else if (r.right > c.right) row.scrollLeft += r.right - c.right;
    });
  }
  const hint = $('.swipe-hint', hero);
  if (row && hint) row.addEventListener('scroll', () => (hint.style.opacity = '0'), { once: true, passive: true });
};

const menu = (hero: HTMLElement) => {
  const btn = $<HTMLButtonElement>('.menu-btn', hero);
  const nav = $('.hero-nav', hero);
  const copy = $('.hero-copy', hero);
  if (!btn || !nav) return;
  const isOpen = () => nav.classList.contains('open');
  const set = (open: boolean) => {
    nav.classList.toggle('open', open);
    hero.classList.toggle('menu-open', open);
    if (copy) copy.inert = open;
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Close' : 'Menu';
    if (open) $<HTMLAnchorElement>('a', nav)?.focus();
  };
  btn.addEventListener('click', () => set(!isOpen()));
  nav.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a')) set(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      set(false);
      btn.focus();
    }
  });
  document.addEventListener('click', (e) => {
    const target = e.target as Node;
    if (isOpen() && !nav.contains(target) && target !== btn) set(false);
  });
  // past 900px the Menu button is hidden, so an open menu would leave the hero copy inert with no way to close it
  matchMedia('(max-width:900px)').addEventListener('change', (e) => {
    if (!e.matches && isOpen()) set(false);
  });
};

const film = (hero: HTMLElement) => {
  const video = $<HTMLVideoElement>('video', hero);
  const btn = $<HTMLButtonElement>('.vt', hero);
  if (!video || !btn) return;
  const base = hero.dataset.media ?? '';
  let paused = false;
  let started = false;
  let visible = true;

  // every play path goes through here, so reduced motion and Save-Data can never be bypassed
  const play = () => {
    if (paused || !started || !visible || reducedMotion.matches || saveData()) return;
    void video.play().catch(() => undefined);
  };
  const attach = () => {
    if (started || reducedMotion.matches || saveData()) return;
    started = true;
    const size = innerWidth <= 900 ? 'm' : innerWidth < 1200 ? '720' : '1080';
    for (const [ext, type] of TYPES) {
      const source = document.createElement('source');
      source.src = `${base}gg-${size}.${ext}?v=3`;
      source.type = type;
      video.appendChild(source);
    }
    video.load();
    hero.classList.add('has-video');
    play();
  };
  const detach = () => {
    video.pause();
    video.replaceChildren();
    video.removeAttribute('src');
    video.load();
    started = false;
    hero.classList.remove('is-playing', 'has-video');
  };

  video.addEventListener('playing', () => hero.classList.add('is-playing'));
  btn.addEventListener('click', () => {
    paused = !video.paused;
    if (paused) video.pause();
    else play();
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
  });
  reducedMotion.addEventListener('change', () => (reducedMotion.matches ? detach() : attach()));
  new IntersectionObserver(
    (entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (!started) return;
      if (visible) play();
      else video.pause();
    },
    { threshold: 0.05 },
  ).observe(hero);

  // the video waits only for the poster, so the two never compete for bandwidth
  const poster = $<HTMLImageElement>('img', hero);
  if (!poster || poster.complete) attach();
  else {
    poster.addEventListener('load', attach, { once: true });
    addEventListener('load', attach, { once: true });
  }
};

const slowNote = (hero: HTMLElement) => {
  const sl = $('.sl', hero);
  const btn = $<HTMLButtonElement>('.sl-b', hero);
  const ms = $('[data-ms]', hero);
  const line = sl?.closest('p');
  if (!sl || !line || !btn || !ms) return;
  const fill = () => {
    const { total } = loadTimings();
    if (total) ms.textContent = String(Math.round(total));
  };
  const set = (open: boolean) => {
    sl.classList.toggle('is-open', open);
    sl.classList.toggle('is-shut', !open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) fill();
  };
  fill();
  const unshut = () => sl.classList.remove('is-shut');
  line.addEventListener('pointerenter', () => {
    unshut();
    fill();
  });
  sl.addEventListener('focusin', fill);
  btn.addEventListener('click', () => set(!sl.classList.contains('is-open')));
  line.addEventListener('pointerleave', unshut);
  sl.addEventListener('focusout', (e) => {
    if (!sl.contains(e.relatedTarget as Node | null)) unshut();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (sl.matches('.is-open, :focus-within') || line.matches(':hover'))) set(false);
  });
  document.addEventListener('click', (e) => {
    if (sl.classList.contains('is-open') && !sl.contains(e.target as Node)) set(false);
  });
  requestFilm(sl, btn, ms, set);
};

// "how?" plays the request film in a full-screen frame, fed this visit's timings; at its end the total flies home
const requestFilm = (sl: HTMLElement, btn: HTMLButtonElement, ms: HTMLElement, set: (open: boolean) => void) => {
  const how = $<HTMLAnchorElement>('.sl-how', sl);
  const text = $('.sl-t', sl);
  if (!how || !text) return;
  // where the number sits, in viewport px; null when the note can't be seen
  const where = () => {
    const r = ms.getBoundingClientRect();
    const t = text.getBoundingClientRect();
    return r.width && r.bottom > 0 && r.top < innerHeight
      ? { ms: [r.x, r.y, r.width, r.height], t: [t.x, t.width], fs: getComputedStyle(ms).fontSize }
      : null;
  };
  const done = (box: Element) => {
    box.remove();
    document.documentElement.style.overflow = '';
  };
  const close = (open?: boolean) => {
    const box = $('.film:not(.out)');
    if (!box) return;
    box.classList.add('out');
    if (open) set(true);
    else btn.focus();
    // WAAPI so reduced motion keeps the fade (the global reduce rule only shortens CSS animations); "how?" takes
    // focus after it, once its visibility transition has started
    void box
      .animate({ opacity: [1, 0] }, { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)', fill: 'forwards' })
      .finished.finally(() => {
        done(box);
        if (open) how.focus();
      });
  };
  how.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    set(false);
    const box = document.createElement('div');
    box.className = 'film';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'What happened when you loaded this page');
    const frame = document.createElement('iframe');
    frame.title = 'What happened when you loaded this page';
    frame.allow = 'autoplay; fullscreen';
    frame.src = `${how.pathname}?live#${encodeURIComponent(JSON.stringify({ ...loadTimings(), at: where() }))}`;
    frame.addEventListener('load', () => frame.focus());
    box.append(frame);
    document.body.append(box);
    document.documentElement.style.overflow = 'hidden';
  });
  addEventListener('message', (e) => {
    const d = e.data as { type?: string; open?: boolean };
    const box = $('.film:not(.out)');
    if (e.origin !== location.origin || !box) return;
    if (d.type === 'request-film:close') close(d.open);
    else if (d.type === 'request-film:where') {
      const at = where();
      // the frame's own dark is about to open onto the page, so the box behind it goes clear
      box.classList.toggle('land', !!at);
      e.source?.postMessage({ type: 'request-film:here', at }, { targetOrigin: location.origin });
    } else if (d.type === 'request-film:land') {
      set(true);
      sl.classList.add('is-writing');
    } else if (d.type === 'request-film:done') {
      done(box);
      sl.classList.remove('is-writing');
      how.focus();
    }
  });
};

export const mount = (hero: HTMLElement) => {
  personas(hero);
  menu(hero);
  film(hero);
  slowNote(hero);
};
