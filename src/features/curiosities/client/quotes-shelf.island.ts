import { $$ } from '@/shared/dom';

// Hover, focus or tap a rectangle to show its quote. Arrow keys move along the shelf; Escape closes.
export const mount = (shelf: HTMLElement) => {
  const buttons = $$<HTMLButtonElement>('button.sl', shelf);
  const panels = $$('.sq', shelf);
  let pinned: HTMLButtonElement | null = null;

  const show = (button: HTMLButtonElement | null) => {
    for (const b of buttons) b.setAttribute('aria-expanded', String(b === button));
    const id = button?.getAttribute('aria-controls');
    for (const panel of panels) panel.classList.toggle('is-open', panel.id === id);
  };

  buttons.forEach((button, i) => {
    button.tabIndex = i === 0 ? 0 : -1;
    button.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') show(button);
    });
    button.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') show(pinned);
    });
    button.addEventListener('focus', () => show(button));
    button.addEventListener('blur', () => show(pinned));
    button.addEventListener('click', () => {
      pinned = pinned === button ? null : button;
      show(pinned ?? (button.matches(':focus-visible') ? button : null));
    });
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        pinned = null;
        show(null);
        return;
      }
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      if (!next) return;
      for (const b of buttons) b.tabIndex = b === next ? 0 : -1;
      next.focus();
    });
  });
  shelf.classList.add('is-ready');
};
