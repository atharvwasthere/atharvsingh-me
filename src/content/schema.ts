import { z } from 'astro/zod';

/** A value that is not confirmed yet. It renders as a visible placeholder and never as a link. */
export const tbc = z.object({ tbc: z.string().min(1) }).strict();
export type Tbc = z.infer<typeof tbc>;
const orTbc = <T extends z.ZodType>(schema: T) => z.union([schema, tbc]);

const url = z.url();
const href = z.string().regex(/^(https?:\/\/|\/|#)/);
const link = z.object({ label: z.string(), href });
const photoId = z.string().min(1);

const seoEntry = z.object({ title: z.string().min(1), description: z.string().min(50) });

export const siteSchema = z.object({
  person: z.object({
    name: z.string(), short: z.string(), city: z.string(), home: z.string(), role: z.string(),
    employer: z.string(), since: z.string(), description: z.string(),
  }),
  links: z.object({ site: url, blog: url, github: url, email: orTbc(z.email()), linkedin: orTbc(url), resume: orTbc(href) }),
  blog: z.object({ name: z.string(), tagline: z.string() }),
  knowsAbout: z.array(z.string()),
  alumniOf: z.string(),
  interests: z.array(z.string()),
  personas: z.array(z.object({
    id: z.enum(['anyone', 'recruiters', 'pm', 'finance', 'designers']),
    label: z.string(),
    text: z.array(z.object({ t: z.string(), em: z.boolean().optional(), note: z.string().optional() })),
    cta: z.object({ label: z.string(), href, arrow: z.enum(['→', '↓']) }),
  })).length(5),
  heroNotes: z.array(z.object({ id: z.string(), note: z.string(), style: z.enum(['circle', 'underline']), place: z.enum(['below', 'above', 'left', 'right']) })),
  seo: z.object({ home: seoEntry, work: seoEntry, workingWithMe: seoEntry, projects: seoEntry }),
});

const workItem = z.object({
  key: z.string().regex(/^[a-z0-9-]+$/), featured: z.boolean().optional(), title: z.string(),
  metric: z.string().optional(), detail: z.string(), post: url.optional(),
});
export const workSchema = z.object({
  home: z.object({ intro: z.string(), links: z.array(link) }),
  employers: z.array(z.object({
    id: z.string(), name: z.string(), logo: z.enum(['powerplay']).optional(), when: z.string(),
    role: z.string(), dates: orTbc(z.string()), pageRole: orTbc(z.string()),
    what: z.string().optional(), pageWhat: z.string(),
    homeBullets: z.array(z.object({ text: z.string(), link: link.optional() })),
    items: z.array(workItem),
  })),
  page: z.object({
    kicker: z.string(),
    numbers: z.array(z.object({ value: z.string(), label: z.string() })).length(3),
    resultsNote: z.string(),
    results: z.array(z.object({ what: z.string(), where: z.string(), before: z.string().optional(), after: z.string(), context: z.string() })),
    skills: z.array(z.object({ label: z.string(), items: z.array(z.string()) })),
    skillsNote: orTbc(z.string()).optional(),
    education: z.object({ school: z.string(), logo: z.enum(['vit']), years: z.string(), cgpa: z.string(), degree: orTbc(z.string()) }),
  }),
});

export const howIWorkSchema = z.object({
  home: z.object({ questions: z.array(z.string()).length(3), cta: link }),
  page: z.object({
    kicker: z.string(), title: z.string(), lede: z.string(), anchorPhoto: photoId,
    groups: z.array(z.object({
      label: z.string(),
      questions: z.array(z.object({
        id: z.string().regex(/^[a-z0-9-]+$/), short: z.string(), q: z.string(), photo: photoId.optional(),
        records: z.array(z.object({ label: z.string(), text: z.string() })),
      })),
    })),
  }),
});

export const projectsSchema = z.object({
  kicker: z.string(), title: z.string(), lede: z.string(),
  photo: z.object({ id: photoId, caption: z.string() }),
  builds: z.array(z.object({
    key: z.string().regex(/^[a-z0-9-]+$/), name: z.string(), what: z.string(),
    facts: z.array(z.object({ text: z.string(), link: link.optional() })),
    link: orTbc(link),
  })),
  buildsMore: z.string(), shelfLede: z.string(),
  tools: z.array(z.object({ name: z.string(), paras: z.array(z.string()) })),
  earlier: z.array(z.object({ name: z.string(), what: z.string(), href: url, label: z.string() })),
});

export const writingSchema = z.object({
  posts: z.array(z.object({ title: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), href: url })),
  series: z.object({ name: z.string(), papers: z.array(z.string()), next: z.array(z.string()), progress: orTbc(z.string()) }),
  photos: z.array(photoId),
});

export const papersSchema = z.object({
  note: orTbc(z.string()).optional(),
  papers: z.array(z.object({ title: z.string(), venue: z.string(), url, status: z.enum(['done', 'now', 'next']) })),
});

export const learningSchema = z.object({
  approach: z.string(), background: z.string(),
  path: z.array(z.object({ step: z.string(), status: z.enum(['done', 'now', 'next']).nullable() })),
});

const film = z.object({
  slug: z.string(), title: z.string(), meta: z.string(), tbc: z.boolean().optional(), note: z.string().optional(),
  tone: z.enum(['paper', 'rust', 'bay', 'ochre']).optional(),
  art: z.object({ key: z.string(), width: z.number(), height: z.number(), alt: z.string().min(1), sizes: z.string(), bigWidth: z.number() }).optional(),
}).refine((f) => Boolean(f.art) !== Boolean(f.tone), 'a film has either poster art or a typographic tone');
export const filmsSchema = z.object({ lede: z.string(), credit: z.string(), featured: z.array(film), rest: z.array(film) });

const clusterPhoto = z.object({ id: photoId, sizes: z.string().optional() });
export const curiositiesSchema = z.object({ clusters: z.array(z.object({ main: clusterPhoto, detail: clusterPhoto.optional() })) });

export const quotesSchema = z.object({
  groups: z.array(z.object({ id: z.string(), label: z.string() })),
  quotes: z.array(z.object({
    id: z.string(), group: z.string(), line: z.string().min(1), source: z.string().optional(),
    still: photoId.optional(), credit: z.string().optional(), hand: z.boolean().optional(),
  })),
});

const dayString = z.string().regex(/^[a-z]{24}$/);
export const scheduleSchema = z.object({
  confirmed: z.boolean(),
  categories: z.array(z.object({ code: z.string().length(1), key: z.string(), name: z.string(), doing: z.string() })),
  days: z.record(z.string(), dayString),
  dayTypes: z.record(z.enum(['weekday', 'saturday', 'sunday']), z.object({ day: z.string(), label: z.string() })),
});

export const lightsSchema = z.array(z.object({
  id: photoId, date: z.string(), group: z.string(), note: z.string(), ar: z.number(),
  pts: z.array(z.tuple([z.number(), z.number(), z.number(), z.string()])),
}));

export const photoSchema = z.object({
  id: photoId,
  /** R2 object key prefix. null until the photo is uploaded; the site then renders a neutral placeholder. */
  key: z.string().nullable(),
  hash: z.string().optional(),
  widths: z.array(z.number()).optional(),
  width: z.number().optional(), height: z.number().optional(),
  alt: z.string().min(1),
  graded: z.boolean().optional(),
  shot: z.enum(['wide', 'medium', 'close', 'detail']).optional(),
  facing: z.enum(['left', 'right', 'camera', 'away', 'none']).optional(),
  focal: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }).optional(),
  symmetric: z.boolean().optional(),
  leadingLines: z.enum(['left', 'right', 'centre']).optional(),
  luminance: z.number().min(0).max(1).optional(),
  colour: z.string().optional(),
  sections: z.array(z.string()),
});
export const registrySchema = z.array(photoSchema);

const slot = z.object({
  photoId, x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive(),
  objectPosition: z.string().optional(), z: z.number().optional(), lift: z.boolean().optional(),
});
const layout = z.object({ h: z.number().positive(), slots: z.array(slot).min(1) });
export const compositionSchema = z.object({
  id: z.string(), placeholder: z.boolean().optional(), dark: z.boolean().optional(),
  spreads: z.array(z.object({ bleed: z.boolean().optional(), gap: z.string().optional(), desktop: layout, phone: layout })),
});

export type Site = z.infer<typeof siteSchema>;
export type Work = z.infer<typeof workSchema>;
export type HowIWork = z.infer<typeof howIWorkSchema>;
export type Projects = z.infer<typeof projectsSchema>;
export type Writing = z.infer<typeof writingSchema>;
export type Papers = z.infer<typeof papersSchema>;
export type Learning = z.infer<typeof learningSchema>;
export type Films = z.infer<typeof filmsSchema>;
export type Film = Films['featured'][number];
export type Curiosities = z.infer<typeof curiositiesSchema>;
export type Quotes = z.infer<typeof quotesSchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
export type Lights = z.infer<typeof lightsSchema>;
export type Photo = z.infer<typeof photoSchema>;
export type Composition = z.infer<typeof compositionSchema>;
export type Spread = Composition['spreads'][number];
export type Slot = Spread['desktop']['slots'][number];
