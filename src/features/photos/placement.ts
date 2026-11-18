import { photo } from '@/content';

const placed = new Map<string, string>();

/** One deliberate placement per photo, site-wide. A second placement fails the production build. */
export const place = (id: string, where: string) => {
  const entry = photo(id);
  const before = placed.get(id);
  if (import.meta.env.PROD && before && before !== where) {
    throw new Error(`Photo "${id}" is placed twice: ${before} and ${where}`);
  }
  placed.set(id, where);
  return entry;
};
