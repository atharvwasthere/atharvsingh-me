import { $, $$, props } from '@/shared/dom';
import { categoryAt, clock, fromDate, hoursOf, type DayType } from '../lib/schedule';
import type { Schedule } from '@/content/schema';

// A typical routine read from the schedule data, shown against the visitor's own clock. Never live tracking.
export const mount = (root: HTMLElement) => {
  const schedule = props<Schedule>(root);
  const range = $<HTMLInputElement>('#dy-r', root);
  const band = $('.dy-band', root);
  const time = $('.dy-t', root);
  const dayLabel = $('.dy-dt', root);
  const mark = $('mark', root);
  const backToNow = $<HTMLButtonElement>('#dy-now', root);
  const live = $('#dy-live', root);
  if (!range || !band || !time || !dayLabel || !mark || !backToNow || !live) return;
  const cells = $$('.dy-cells i', root);
  const radios = $$<HTMLInputElement>('input[name=dyt]', root);

  let type: DayType = 'weekday';
  let following = true;

  const paint = () => {
    const hours = hoursOf(schedule, type);
    cells.forEach((cell, hour) => {
      cell.className = `k-${schedule.categories.find((c) => c.code === hours[hour])?.key ?? 'sleep'}`;
    });
  };
  const speak = () => {
    const minutes = Number(range.value);
    const category = categoryAt(schedule, type, minutes);
    band.style.setProperty('--p', String((minutes + 7.5) / 1440));
    time.textContent = clock(minutes);
    dayLabel.textContent = schedule.dayTypes[type]?.label ?? '';
    mark.className = `k-${category.key}`;
    mark.textContent = category.doing;
    range.setAttribute('aria-valuetext', `${clock(minutes)}, ${category.name}${schedule.confirmed ? '' : ' (illustrative)'}`);
  };
  const setType = (next: DayType) => {
    type = next;
    for (const radio of radios) radio.checked = radio.value === next;
    paint();
    speak();
  };
  const follow = () => {
    const now = fromDate(new Date());
    following = true;
    range.value = String(now.minutes);
    setType(now.type);
    live.hidden = false;
    backToNow.hidden = true;
  };
  const release = () => {
    if (!following) return;
    following = false;
    live.hidden = true;
    backToNow.hidden = false;
  };

  range.addEventListener('input', () => {
    release();
    speak();
  });
  for (const radio of radios) {
    radio.addEventListener('change', () => {
      release();
      setType(radio.value as DayType);
    });
  }
  backToNow.addEventListener('click', () => {
    follow();
    range.focus();
  });
  follow();
  const sync = () => {
    if (!following) return;
    const now = fromDate(new Date());
    if (now.minutes !== Number(range.value) || now.type !== type) {
      range.value = String(now.minutes);
      setType(now.type);
    }
  };
  setInterval(sync, 30000);
  // hidden tabs throttle the interval; catch up the moment the tab is seen again
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync());
};
