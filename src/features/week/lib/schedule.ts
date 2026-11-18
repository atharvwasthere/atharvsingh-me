import type { Schedule } from '@/content/schema';

export type DayType = 'weekday' | 'saturday' | 'sunday';
type Category = Schedule['categories'][number];

const FALLBACK: Category = { code: 'z', key: 'sleep', name: 'Sleep', doing: 'asleep' };

/** "21:15" from minutes since midnight. */
export const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** The 24 hour codes for a kind of day. */
export const hoursOf = (schedule: Schedule, type: DayType): string =>
  schedule.days[schedule.dayTypes[type]?.day ?? ''] ?? '';

export const categoryAt = (schedule: Schedule, type: DayType, minutes: number): Category => {
  const code = hoursOf(schedule, type)[Math.floor(minutes / 60)];
  return schedule.categories.find((c) => c.code === code) ?? FALLBACK;
};

/** The kind of day and the quarter-hour for a local date. */
export const fromDate = (date: Date): { type: DayType; minutes: number } => {
  const weekday = date.getDay();
  const type: DayType = weekday === 6 ? 'saturday' : weekday === 0 ? 'sunday' : 'weekday';
  return { type, minutes: Math.floor((date.getHours() * 60 + date.getMinutes()) / 15) * 15 };
};
