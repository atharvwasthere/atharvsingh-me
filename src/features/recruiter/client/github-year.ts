const EASE = 'cubic-bezier(.23,1,.32,1)';
const typing = () => (document.activeElement as HTMLElement | null)?.matches('input,textarea,select,[contenteditable]') ?? false;

export const mount = (box: HTMLElement): ((e: Event) => void) => {
  const pn = box.querySelector<HTMLElement>('.gh-pn')!;
  const svg = box.querySelector('svg')!;
  const hover = matchMedia('(hover:hover) and (pointer:fine)');
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  let dotShown = false;
  let keys = '';

  const say = (html: string, at: Element) => {
    const b = box.getBoundingClientRect();
    const r = at.getBoundingClientRect();
    pn.style.left = `${r.left - b.left + r.width / 2}px`;
    pn.style.top = `${r.bottom - b.top}px`;
    pn.innerHTML = html;
    pn.classList.add('on');
  };
  const cell = (e: Event) => (e.target as Element).closest?.('rect[data-n]');
  const show = (e: Event, click: boolean) => {
    const c = cell(e);
    if (!c) return;
    const n = Number(c.getAttribute('data-n'));
    if (n === 0 && click) {
      say(`a day off. it happens.${dotShown ? '' : '<i class="gh-dot"></i>'}`, c);
      dotShown = true;
      return;
    }
    say(`${n} on ${c.getAttribute('data-d')}${c.hasAttribute('data-top') ? '<br>busiest day of the year' : ''}`, c);
  };
  const onKey = (e: KeyboardEvent) => {
    if (typing() || e.key.length !== 1) return;
    keys = (keys + e.key.toLowerCase()).slice(-4);
    if (keys !== 'fafo') return;
    keys = '';
    const rects = [...svg.querySelectorAll('rect[data-n]')];
    const stagger = Math.min(4, 1200 / rects.length);
    if (!still.matches) rects.forEach((r, i) => r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: i * stagger, easing: EASE, fill: 'backwards' }));
    setTimeout(() => say('find out.', svg), still.matches ? 0 : rects.length * stagger);
  };

  const handle = (e: Event) => {
    if (e instanceof KeyboardEvent) onKey(e);
    else if (e.type === 'click') show(e, true);
    else if (hover.matches) show(e, false);
  };
  box.addEventListener('pointerover', handle);
  box.addEventListener('pointerleave', () => hover.matches && pn.classList.remove('on'));
  box.addEventListener('click', handle);
  addEventListener('keydown', handle);
  return handle;
};
