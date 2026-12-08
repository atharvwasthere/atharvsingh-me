import { $, $$ } from '@/shared/dom';

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Kolkata' });

export const mount = (el: HTMLElement) => {
  const pen = $('[data-blr]', el);
  if (pen) {
    const tick = () => (pen.textContent = `${time.format(new Date())} here right now`);
    tick();
    setInterval(tick, 20_000);
  }
  // touch has no hover: a tap pins the note, a second tap lets it go
  for (const b of $$<HTMLButtonElement>('.mi-b', el)) b.addEventListener('click', () => b.parentElement?.classList.toggle('on'));
};
