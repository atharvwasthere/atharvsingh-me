import { $$, reducedMotion } from '@/shared/dom';

type Figures = typeof import('./wall-figures');

let figures: Promise<Figures> | undefined;

// Each figure draws when it nears the screen; the figures' chunk is fetched for the first one, not with the page.
export const mount = (wall: HTMLElement): void => {
  const io = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || !(target instanceof HTMLElement)) continue;
        io.unobserve(target);
        figures ??= import('./wall-figures');
        void figures
          .then((f) => {
            const make = f[target.dataset.fig as keyof Figures];
            make(target, { intensity: 0.7, play: !reducedMotion.matches, theme: target.closest('.wl-dk') ? 'dark' : 'light' });
          })
          .catch(() => target.classList.add('wl-nofig'));
      }
    },
    { rootMargin: '200px 0px' },
  );
  for (const el of $$('[data-fig]', wall)) io.observe(el);
};
