import { $, $$, reducedMotion, saveData } from '@/shared/dom';

const TYPES = [
  ['webm', 'video/webm'],
  ['mp4', 'video/mp4'],
] as const;

const personas = (hero: HTMLElement) => {
  for (const input of $$<HTMLInputElement>('.who input', hero)) {
    input.addEventListener('change', () => {
      const url = new URL(location.href);
      url.searchParams.set('for', input.value);
      history.replaceState(null, '', url);
    });
    input.addEventListener('focus', () => {
      input.closest('label')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  }
  const row = $('.who-row', hero);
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
      source.src = `${base}gg-${size}.${ext}`;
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

  const later = () =>
    'requestIdleCallback' in window ? requestIdleCallback(attach, { timeout: 1500 }) : setTimeout(attach, 600);
  if (document.readyState === 'complete') later();
  else addEventListener('load', later);
};

export const mount = (hero: HTMLElement) => {
  personas(hero);
  menu(hero);
  film(hero);
};
