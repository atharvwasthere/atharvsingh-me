import type { z } from 'astro/zod';
import * as s from './schema';
import siteJson from './data/site.json';
import workJson from './data/work.json';
import howJson from './data/how-i-work.json';
import projectsJson from './data/projects.json';
import writingJson from './data/writing.json';
import papersJson from './data/papers.json';
import learningJson from './data/learning.json';
import filmsJson from './data/films.json';
import curiositiesJson from './data/curiosities.json';
import quotesJson from './data/quotes.json';
import scheduleJson from './data/schedule.json';
import lightsJson from './data/lights.json';
import registryJson from './photos/registry.json';
import daysJson from './compositions/days.json';
import nightsJson from './compositions/nights.json';
import nightsAfterJson from './compositions/nights-after.json';

const load = <T extends z.ZodType>(name: string, schema: T, data: unknown): z.infer<T> => {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const lines = result.error.issues.map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`);
  throw new Error(`Invalid content in ${name}:\n${lines.join('\n')}`);
};

export const site = load('data/site.json', s.siteSchema, siteJson);
export const work = load('data/work.json', s.workSchema, workJson);
export const howIWork = load('data/how-i-work.json', s.howIWorkSchema, howJson);
export const projects = load('data/projects.json', s.projectsSchema, projectsJson);
export const writing = load('data/writing.json', s.writingSchema, writingJson);
export const papers = load('data/papers.json', s.papersSchema, papersJson);
export const learning = load('data/learning.json', s.learningSchema, learningJson);
export const films = load('data/films.json', s.filmsSchema, filmsJson);
export const curiosities = load('data/curiosities.json', s.curiositiesSchema, curiositiesJson);
export const quotes = load('data/quotes.json', s.quotesSchema, quotesJson);
export const schedule = load('data/schedule.json', s.scheduleSchema, scheduleJson);
export const lights = load('data/lights.json', s.lightsSchema, lightsJson);
export const registry = load('photos/registry.json', s.registrySchema, registryJson);
export const compositions = {
  days: load('compositions/days.json', s.compositionSchema, daysJson),
  nights: load('compositions/nights.json', s.compositionSchema, nightsJson),
  nightsAfter: load('compositions/nights-after.json', s.compositionSchema, nightsAfterJson),
};

const byId = new Map(registry.map((p) => [p.id, p]));
if (byId.size !== registry.length) throw new Error('photos/registry.json has duplicate photo ids');

/** Every photo reference must resolve; a missing id fails the build. */
export const photo = (id: string): s.Photo => {
  const found = byId.get(id);
  if (!found) throw new Error(`Photo "${id}" is referenced but is not in photos/registry.json`);
  return found;
};

export const isTbc = (value: unknown): value is s.Tbc =>
  typeof value === 'object' && value !== null && 'tbc' in value;
