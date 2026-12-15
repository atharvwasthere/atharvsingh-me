import { $$ } from '@/shared/dom';

// A tap pins a spine's card open; arrow keys move along the spines; Escape or a tap off the shelf unpins.
export const mount = (shelf: HTMLElement) => {
  const spines = $$<HTMLButtonElement>('.qsh-sp', shelf);
  const pin = (spine: HTMLButtonElement | null) => {
    for (const s of spines) {
      s.parentElement?.classList.toggle('q-on', s === spine);
      s.setAttribute('aria-expanded', String(s === spine));
    }
  };

  // a pinned card sits over the page, so a tap anywhere off the shelf lets it go
  document.addEventListener('pointerdown', (e) => {
    if (!shelf.contains(e.target as Node)) pin(null);
  });

  spines.forEach((spine, i) => {
    spine.addEventListener('click', () => pin(spine.getAttribute('aria-expanded') === 'true' ? null : spine));
    spine.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') return pin(null);
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      spines[Math.min(Math.max(i + step, 0), spines.length - 1)]?.focus();
    });
  });
};
