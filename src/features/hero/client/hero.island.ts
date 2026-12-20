import { $, $$ } from '@/shared/dom';
import { loadTimings } from '@/shared/timing';

// /working-with-me tints its highlighter with the persona chosen here
const remember = (id: string) => {
  try {
    localStorage.setItem('for', id);
  } catch {
    // storage blocked: that page keeps its neutral mark
  }
};

const personas = (hero: HTMLElement) => {
  const row = $('.who-row', hero);
  // a ?for= deep link is checked by the inline script before this runs
  const linked = $<HTMLInputElement>('.who input:checked', hero);
  if (linked && new URLSearchParams(location.search).has('for')) remember(linked.value);
  for (const input of $$<HTMLInputElement>('.who input', hero)) {
    input.addEventListener('change', () => {
      const url = new URL(location.href);
      url.searchParams.set('for', input.value);
      history.replaceState(null, '', url);
      remember(input.value);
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

// every pen note under a persona's segment; only the "slow" one carries the live timing and the request film
const penNote = (sl: HTMLElement) => {
  const btn = $('.sl-b', sl);
  const ms = $('[data-ms]', sl);
  const line = sl.closest('p');
  if (!line || !btn) return;
  const fill = () => {
    const { total } = loadTimings();
    if (ms && total) ms.textContent = String(Math.round(total));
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
  if (!(btn instanceof HTMLButtonElement))
    btn.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      btn.click();
    });
  line.addEventListener('pointerleave', unshut);
  sl.addEventListener('focusout', (e) => {
    if (sl.contains(e.relatedTarget as Node | null)) return;
    // a text note covers the CTA on phones, so tabbing on closes it
    if (!ms) set(false);
    unshut();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && (sl.matches('.is-open, :focus-within') || line.matches(':hover'))) set(false);
  });
  document.addEventListener('click', (e) => {
    if (sl.classList.contains('is-open') && !sl.contains(e.target as Node)) set(false);
  });
  if (ms) requestFilm(sl, btn, ms, set);
};

// "how?" plays the request film in a full-screen frame, fed this visit's timings; at its end the total flies home
const requestFilm = (sl: HTMLElement, btn: HTMLElement, ms: HTMLElement, set: (open: boolean) => void) => {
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

// touch has no hover: a tap on the A spells the name instead of reloading home; a tap elsewhere or Escape hides it
const nameEgg = (hero: HTMLElement) => {
  const sig = $<HTMLAnchorElement>('.sig', hero);
  if (!sig) return;
  let touch = false;
  sig.addEventListener('pointerdown', (e) => (touch = e.pointerType !== 'mouse'));
  sig.addEventListener('click', (e) => {
    if (!touch) return;
    e.preventDefault();
    sig.classList.toggle('is-named');
  });
  document.addEventListener('pointerdown', (e) => {
    if (!sig.contains(e.target as Node)) sig.classList.remove('is-named');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') sig.classList.remove('is-named');
  });
};

export const mount = (hero: HTMLElement) => {
  personas(hero);
  menu(hero);
  nameEgg(hero);
  $$('.sl', hero).forEach(penNote);
};
