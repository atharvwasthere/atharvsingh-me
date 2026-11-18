import { $, $$ } from '@/shared/dom';
import { mountCounters } from './counters';

const vertex = (root: HTMLElement) => {
  const vx = $('.vx', root);
  const cap = $('#vx-cap', root);
  const caps = $<HTMLScriptElement>('#vx-caps', root)?.textContent;
  if (!vx || !cap || !caps) return;
  const lines = JSON.parse(caps) as string[];
  const steps = $$<HTMLButtonElement>('.cs-vx .cs-step', root);
  const go = (s: number) => {
    vx.dataset.s = String(s);
    steps.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.s) === s)));
    cap.textContent = lines[s - 1] ?? '';
  };
  steps.forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.s))));
};

/** Mirrors a radio group onto the data-v attribute the CSS reads. */
const radios = (root: HTMLElement, name: string, target: HTMLElement | null) => {
  if (!target) return;
  $$<HTMLInputElement>(`input[name=${name}]`, root).forEach((r) => {
    r.addEventListener('change', () => {
      target.dataset.v = r.value;
    });
  });
};

export const mount = (root: HTMLElement): void => {
  vertex(root);
  const bd = $('.bd', root);
  radios(root, 'bdv', bd);
  if (bd) mountCounters(root);
  radios(root, 'alv', $('.cs-al', root));
};
