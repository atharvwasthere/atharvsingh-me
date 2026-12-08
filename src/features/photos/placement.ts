import { photo } from '@/content';

const placed = new Map<string, string>();

/** One deliberate placement per photo per page. A second placement on the same page fails the production build. */
export const place = (id: string, where: string) => {
  const entry = photo(id);
  const key = `${where.split('/')[0]}:${id}`;
  const before = placed.get(key);
  if (import.meta.env.PROD && before && before !== where) {
    throw new Error(`Photo "${id}" is placed twice: ${before} and ${where}`);
  }
  placed.set(key, where);
  return entry;
};
