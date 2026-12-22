import { z } from 'astro/zod';

/** A value that is not confirmed yet. It renders as a visible placeholder and never as a link. */
export const tbc = z.object({ tbc: z.string().min(1) }).strict();
export type Tbc = z.infer<typeof tbc>;
const orTbc = <T extends z.ZodType>(schema: T) => z.union([schema, tbc]);

const url = z.url();
const href = z.string().regex(/^(https?:\/\/|\/|#)/);
const link = z.object({ label: z.string(), href });
const photoId = z.string().min(1);

// 155 is about where search results cut a description off
const seoEntry = z.object({ title: z.string().min(1), description: z.string().min(50).max(155) });
const distinct = (key: 'title' | 'description') => (seo: Record<string, z.infer<typeof seoEntry>>) =>
  new Set(Object.values(seo).map((e) => e[key])).size === Object.keys(seo).length;

export const siteSchema = z.object({
  person: z.object({
    name: z.string(), short: z.string(), city: z.string(), home: z.string(), role: z.string(),
    employer: z.string(), employerUrl: url, employerSameAs: z.array(url), handle: z.string(), since: z.string(), description: z.string(),
  }),
  links: z.object({ site: url, blog: url, github: url, email: orTbc(z.email()), linkedin: orTbc(url), x: url, resume: orTbc(z.string().regex(/^resume\/[\w.-]+\.pdf$/)) }),
  blog: z.object({ name: z.string(), tagline: z.string() }),
  knowsAbout: z.array(z.string()),
  alumniOf: z.string(),
  /** five, in order: CuriositiesSection draws one doodle per position */
  interests: z.array(z.object({ label: z.string(), note: z.string() })).length(5),
  /** the Gita verse in every footer: Devanagari, with the English as a pen note */
  credo: z.object({ sanskrit: z.string(), english: z.string() }),
  personas: z.array(z.object({
    id: z.enum(['anyone', 'recruiters', 'pm', 'finance', 'designers']),
    label: z.string(),
    /** note: 'load' is the live page-load timing; any other text is a pen note under that segment */
    /** key: the persona's key words, coloured; true marks the whole segment, a string marks that part of it */
    text: z.array(z.object({ t: z.string(), em: z.boolean().optional(), note: z.string().optional(), key: z.union([z.literal(true), z.string()]).optional() })
      .refine((s) => typeof s.key !== 'string' || s.t.includes(s.key), 'key must appear in t')),
    cta: z.object({ label: z.string(), href }),
  })).length(5),
  seo: z
    .object({ home: seoEntry, work: seoEntry, workingWithMe: seoEntry, projects: seoEntry, photos: seoEntry, notFound: seoEntry })
    .refine(distinct('title'), 'two routes share a title')
    .refine(distinct('description'), 'two routes share a description'),
});

const workItem = z.object({
  key: z.string().regex(/^[a-z0-9-]+$/), featured: z.boolean().optional(), title: z.string(),
  metric: z.string().optional(), detail: z.string(), post: url.optional(),
});
const homeBullet = z.object({ text: z.string(), link: link.optional() });
export const workSchema = z.object({
  home: z.object({ intro: z.string(), links: z.array(link) }),
  employers: z.array(z.object({
    id: z.string(), name: z.string(), logo: z.enum(['powerplay']).optional(), when: z.string(),
    role: z.string(), dates: orTbc(z.string()), brief: z.string(), pageRole: orTbc(z.string()),
    what: z.string().optional(), pageWhat: z.string(),
    homeBullets: z.array(homeBullet), homeMore: z.array(homeBullet).optional(),
    items: z.array(workItem),
  })),
  page: z.object({
    headline: z.string(), seeking: z.string(),
    numbers: z.array(z.object({ value: z.string(), label: z.string() })).length(3),
    stack: z.array(z.string()),
    /** /work's cases, in order: item keys; Experience leaves these out */
    cases: z.array(z.string()),
    results: z.array(z.object({ what: z.string(), where: z.string(), before: z.string().optional(), after: z.string(), context: z.string() })),
    skills: z.array(z.object({ label: z.string(), items: z.array(z.string()) })),
    skillsNote: orTbc(z.string()).optional(),
    education: z.object({ school: z.string(), logo: z.enum(['vit']), years: z.string(), cgpa: z.string(), degree: orTbc(z.string()) }),
  }),
});

export const howIWorkSchema = z.object({
  home: z.object({ questions: z.array(z.string()).length(3), cta: link }),
  page: z.object({
    title: z.string(), lede: z.string(),
    groups: z.array(z.object({
      label: z.string(),
      questions: z.array(z.object({
        id: z.string().regex(/^[a-z0-9-]+$/), short: z.string(), q: z.string(), photo: photoId.optional(),
        records: z.array(z.object({ label: z.string(), text: z.string() })),
      })),
    })),
  }),
  /** /working-with-me: one row per stance; `mark` is the phrase in the stance that carries the highlighter; `photo` pops up from it on hover, focus or tap. */
  ledger: z.object({
    /** beside the title */
    photo: photoId,
    rows: z.array(z.object({ stance: z.string(), mark: z.string(), text: z.string(), photo: photoId.optional() }).refine((r) => r.stance.includes(r.mark), 'mark must appear in stance')).min(1),
    /** the last thing on the page, big and alone above the footer; its quotation marks are part of the text */
    closer: z.string(),
  }),
});

export const projectsSchema = z.object({
  title: z.string(),
  photo: z.object({ id: photoId, caption: z.string() }),
  builds: z.array(z.object({
    key: z.string().regex(/^[a-z0-9-]+$/), name: z.string(), what: z.string(),
    facts: z.array(z.object({ text: z.string(), link: link.optional() })),
    link: orTbc(link),
  })),
  buildsMore: z.string(), shelfLede: z.string(),
  /** no href when the repo is private */
  earlier: z.array(z.object({ name: z.string(), what: z.string(), href: url.optional(), label: z.string().optional() })),
});

export const writingSchema = z.object({
  posts: z.array(z.object({ title: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), href: url })),
  /** the series' paper list is the /projects shelf (papers.json), so the two can't disagree */
  series: z.object({ name: z.string() }),
});

export const papersSchema = z.object({
  /** short: the name the home page's series list uses */
  papers: z.array(z.object({ title: z.string(), short: z.string(), venue: z.string(), url, status: z.enum(['done', 'now', 'next']) })),
});

const film = z.object({
  slug: z.string(), title: z.string(), meta: z.string(), tbc: z.boolean().optional(), note: z.string().optional(),
  tone: z.enum(['paper', 'rust', 'bay', 'ochre']).optional(),
  art: z.object({ key: z.string(), width: z.number(), height: z.number(), alt: z.string().min(1), sizes: z.string(), bigWidth: z.number(),
    /** the picture carries its own title, so the tile shows no text label */
    titled: z.boolean().optional() }).optional(),
}).refine((f) => Boolean(f.art) !== Boolean(f.tone), 'a film has either poster art or a typographic tone');
export const filmsSchema = z.object({ lede: z.string(), credit: z.string(), featured: z.array(film), rest: z.array(film) });

const clusterPhoto = z.object({ id: photoId, sizes: z.string().optional() });
export const curiositiesSchema = z.object({
  clusters: z.array(z.object({ main: clusterPhoto, detail: clusterPhoto.optional(), when: z.string() })),
});

export const quotesSchema = z.object({
  groups: z.array(z.object({ id: z.string(), label: z.string() })),
  quotes: z.array(z.object({
    id: z.string(), group: z.string(), line: z.string().min(1), source: z.string().optional(),
    still: photoId.optional(), credit: z.string().optional(),
    /** the still already shows the line (subtitles), so the card doesn't print it again */
    lineInStill: z.boolean().optional(),
  })),
});

const dayString = z.string().regex(/^[a-z]{24}$/);
export const scheduleSchema = z.object({
  confirmed: z.boolean(),
  categories: z.array(z.object({ code: z.string().length(1), key: z.string(), name: z.string(), doing: z.string() })),
  days: z.record(z.string(), dayString),
  dayTypes: z.record(z.enum(['weekday', 'saturday', 'sunday']), z.object({ day: z.string(), label: z.string() })),
});

/** The GitHub contribution calendar for one year, as the GraphQL API returned it: [date, count] per day. */
export const githubCalendarSchema = z.object({
  login: z.string(), year: z.number().int(), fetchedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), total: z.number().int().nonnegative(),
  days: z.array(z.tuple([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.number().int().nonnegative()])).min(365),
});

export const lightsSchema = z.array(z.object({
  id: photoId, date: z.string(), group: z.string(), note: z.string(), ar: z.number(),
  pts: z.array(z.tuple([z.number(), z.number(), z.number(), z.string()])),
}));

/** /photos: "taken" is "YYYY-MM-DD HH:MM", a bare date, or null; without a time, m places the photo in the day. */
export const photosDaySchema = z.object({
  photos: z.array(z.object({
    id: photoId,
    taken: z.string().regex(/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/).nullable(),
    m: z.number().int().min(0).max(1439).optional(),
    alt: z.string().min(1).optional(),
  }).refine((p) => p.taken?.length === 16 || p.m !== undefined, 'a photo without a time needs m')),
});

export const photoSchema = z.object({
  id: photoId,
  /** R2 object key prefix. null until the photo is uploaded; the site then renders a neutral placeholder. */
  key: z.string().nullable(),
  hash: z.string().optional(),
  widths: z.array(z.number()).optional(),
  width: z.number().optional(), height: z.number().optional(),
  alt: z.string().min(1),
  graded: z.boolean().optional(),
  /** Overrides the ingest tool's automatic look: crisp-cool grade or the untouched as-shot. */
  look: z.enum(['crisp-cool', 'as-shot']).optional(),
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

// share cards (og:image) on the media origin; the files sit in .media/og/ and on R2 under og/
const shareCardSchema = z.object({ key: z.string(), width: z.number(), height: z.number(), alt: z.string() });
export const ogSchema = z.object({ home: shareCardSchema, work: shareCardSchema, wwm: shareCardSchema });

export type Site = z.infer<typeof siteSchema>;
export type Work = z.infer<typeof workSchema>;
export type HowIWork = z.infer<typeof howIWorkSchema>;
export type Projects = z.infer<typeof projectsSchema>;
export type Writing = z.infer<typeof writingSchema>;
export type Papers = z.infer<typeof papersSchema>;
export type Films = z.infer<typeof filmsSchema>;
export type Film = Films['featured'][number];
export type Curiosities = z.infer<typeof curiositiesSchema>;
export type Quotes = z.infer<typeof quotesSchema>;
export type Schedule = z.infer<typeof scheduleSchema>;
export type GithubCalendar = z.infer<typeof githubCalendarSchema>;
export type Lights = z.infer<typeof lightsSchema>;
export type PhotosDay = z.infer<typeof photosDaySchema>;
export type Photo = z.infer<typeof photoSchema>;
