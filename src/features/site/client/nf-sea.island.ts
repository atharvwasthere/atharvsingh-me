import { reducedMotion, saveData } from '@/shared/dom';

// The 404's sea. The poster is the page; the loop attaches after load, never under reduced motion or Save-Data, and pauses off screen.
export const mount = (fig: HTMLElement): void => {
  const video = fig.querySelector('video');
  const btn = fig.querySelector<HTMLButtonElement>('.vt');
  if (!video || !btn) return;
  const base = fig.dataset.media ?? '';
  let paused = false;
  let started = false;
  let visible = true;
  const play = () => {
    if (paused || !started || !visible || reducedMotion.matches || saveData()) return;
    void video.play().catch(() => undefined);
  };
  const attach = () => {
    if (started || reducedMotion.matches || saveData()) return;
    started = true;
    const size = innerWidth <= 900 ? 854 : 1280;
    for (const ext of ['webm', 'mp4']) {
      const s = document.createElement('source');
      s.src = `${base}nf-${size}.${ext}`;
      s.type = `video/${ext}`;
      video.appendChild(s);
    }
    video.load();
    fig.classList.add('has-video');
    play();
  };
  video.addEventListener('playing', () => fig.classList.add('is-playing'));
  btn.addEventListener('click', () => {
    paused = !video.paused;
    if (paused) video.pause();
    else play();
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) video.pause();
    else (started ? play : attach)();
  });
  new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) play();
    else video.pause();
  }).observe(fig);
  const later = () => ('requestIdleCallback' in window ? requestIdleCallback(attach, { timeout: 1500 }) : setTimeout(attach, 600));
  if (document.readyState === 'complete') later();
  else addEventListener('load', later);
};
