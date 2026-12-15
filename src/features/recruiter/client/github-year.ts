export const mount = (box: HTMLElement): ((e: Event) => void) => {
  const pn = box.querySelector<HTMLElement>('.gh-pn')!;
  const hover = matchMedia('(hover:hover) and (pointer:fine)');
  let dotShown = false;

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
  const handle = (e: Event) => {
    if (e.type === 'click') show(e, true);
    else if (hover.matches) show(e, false);
  };
  box.addEventListener('pointerover', handle);
  box.addEventListener('pointerleave', () => hover.matches && pn.classList.remove('on'));
  box.addEventListener('click', handle);
  // on touch the note is placed once, so it goes when the strip scrolls under it or a tap lands off a day
  const hide = () => pn.classList.remove('on');
  box.querySelector('.gh-scroll')?.addEventListener('scroll', hide, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (!cell(e)) hide();
  });
  return handle;
};
