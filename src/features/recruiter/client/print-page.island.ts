import { $$ } from '@/shared/dom';

export const mount = (el: HTMLElement): void => {
  el.addEventListener('click', () => print());
  let opened: HTMLDetailsElement[] = [];
  addEventListener('beforeprint', () => {
    $$<HTMLDetailsElement>('details:not([open])').forEach((d) => {
      d.open = true;
      opened.push(d);
    });
  });
  addEventListener('afterprint', () => {
    opened.forEach((d) => {
      d.open = false;
    });
    opened = [];
  });
};
