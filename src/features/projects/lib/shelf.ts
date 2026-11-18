import type { Papers } from '@/content/schema';

export type Paper = Papers['papers'][number];
export type Status = Paper['status'];
export type Shelf = Record<Status, string[]>;

export const ORDER: readonly Status[] = ['done', 'now', 'next'];
export const DEFAULT_DRAWER: Status = 'next';
export const NAME: Record<Status, string> = { done: 'Done', now: 'Now', next: 'Next' };
const SUB: Record<Status, string> = { done: 'written up', now: 'reading now', next: 'queued' };
const WORD = ['No papers', 'One paper', 'Two papers', 'Three papers', 'Four papers', 'Five papers', 'Six papers', 'Seven papers'];

export const isStatus = (value: unknown): value is Status => (ORDER as readonly unknown[]).includes(value);

/** The polite read-out for an open drawer, e.g. "Next: queued. Seven papers." */
export const sayFor = (s: Status, n: number): string => `${NAME[s]}: ${SUB[s]}. ${WORD[n] ?? `${n} papers`}.`;

export const byStatus = (papers: readonly Paper[]): Record<Status, Paper[]> => ({
  done: papers.filter((p) => p.status === 'done'),
  now: papers.filter((p) => p.status === 'now'),
  next: papers.filter((p) => p.status === 'next'),
});

export const titles = (groups: Record<Status, Paper[]>): Shelf => ({
  done: groups.done.map((p) => p.title),
  now: groups.now.map((p) => p.title),
  next: groups.next.map((p) => p.title),
});
