import { $, $$ } from '@/shared/dom';

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' });

export const mount = (el: HTMLElement) => {
  const pen = $('[data-blr]', el);
  if (pen) {
    const tick = () => (pen.textContent = `${time.format(new Date())} here right now`);
    tick();
    setInterval(tick, 20_000);
  }
  // touch has no hover: a tap pins the note (one at a time); a second tap, a tap elsewhere or Escape lets it go
  const notes = $$<HTMLElement>('.mi', el);
  const show = (note: HTMLElement | null) => notes.forEach((n) => n.classList.toggle('on', n === note));
  for (const b of $$<HTMLButtonElement>('.mi-b', el)) {
    b.addEventListener('click', () => {
      const note = b.closest<HTMLElement>('.mi');
      show(note?.classList.contains('on') ? null : note);
    });
  }
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest?.('.mi')) show(null);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') show(null);
  });
};
