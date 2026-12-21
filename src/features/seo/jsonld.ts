import { isTbc, photo, projects, site } from '@/content';
import { firstCommit, lastCommit } from '@/shared/git-dates';
import { mediaUrl } from '@/shared/media';

const ORIGIN = site.links.site;
export const PERSON_ID = `${ORIGIN}/#person`;
const WEBSITE_ID = `${ORIGIN}/#website`;
const LANG = 'en-IN';
const CITY = 'Bangalore';
const abs = (path: string) => new URL(path, `${ORIGIN}/`).href;

const { person: me, links } = site;
const [givenName, ...rest] = me.name.split(' ');
// the photo at the top of /work
const portrait = photo('ddbf37fb');

const person = () => ({
  '@type': 'Person',
  '@id': PERSON_ID,
  name: me.name,
  givenName,
  familyName: rest.join(' '),
  alternateName: [me.short, me.handle],
  url: `${ORIGIN}/`,
  image: abs(mediaUrl(`${portrait.key}/${portrait.hash}/w1000.webp`)),
  ...(isTbc(links.email) ? {} : { email: `mailto:${links.email}` }),
  description: me.description,
  jobTitle: me.role,
  hasOccupation: { '@type': 'Occupation', name: me.role, occupationLocation: { '@type': 'City', name: CITY } },
  address: { '@type': 'PostalAddress', addressLocality: CITY, addressCountry: 'IN' },
  worksFor: { '@type': 'Organization', name: me.employer, url: me.employerUrl, sameAs: me.employerSameAs },
  alumniOf: { '@type': 'CollegeOrUniversity', name: site.alumniOf },
  knowsAbout: site.knowsAbout,
  // these are what tell engines this Atharv Singh apart from others with the name
  sameAs: [links.github, ...(isTbc(links.linkedin) ? [] : [links.linkedin]), links.blog, links.x],
});

const website = () => ({
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: me.name,
  url: `${ORIGIN}/`,
  inLanguage: LANG,
  publisher: { '@id': PERSON_ID },
});

const breadcrumb = (path: string, name: string) => ({
  '@type': 'BreadcrumbList',
  '@id': `${ORIGIN}${path}#breadcrumb`,
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
    { '@type': 'ListItem', position: 2, name, item: `${ORIGIN}${path}` },
  ],
});

const page = (path: string, name: string, extra: object = {}) => ({
  '@type': 'WebPage',
  '@id': `${ORIGIN}${path}#page`,
  url: `${ORIGIN}${path}`,
  name,
  isPartOf: { '@id': WEBSITE_ID },
  inLanguage: LANG,
  about: { '@id': PERSON_ID },
  ...extra,
});

/** A subpage: its WebPage, with a Home → page breadcrumb. */
const subpage = (path: string, crumb: string, name: string, extra: object = {}) => [
  page(path, name, { breadcrumb: { '@id': `${ORIGIN}${path}#breadcrumb` }, ...extra }),
  breadcrumb(path, crumb),
];

const graph = (...nodes: object[]) => ({ '@context': 'https://schema.org', '@graph': [website(), person(), ...nodes] });

export const homeGraph = () => {
  const created = firstCommit();
  return graph({
    '@type': 'ProfilePage',
    '@id': `${ORIGIN}/#page`,
    url: `${ORIGIN}/`,
    name: me.name,
    isPartOf: { '@id': WEBSITE_ID },
    inLanguage: LANG,
    mainEntity: { '@id': PERSON_ID },
    ...(created ? { dateCreated: created } : {}),
    dateModified: lastCommit('src'),
  });
};

export const workGraph = () => graph(...subpage('/work/', 'For recruiters', `${me.name}, the 60-second version`));

export const workingWithMeGraph = () =>
  graph(...subpage('/working-with-me/', 'Working with me', site.seo.workingWithMe.title, { mainEntity: { '@id': PERSON_ID } }));

export const photosGraph = () => graph(...subpage('/photos/', 'Photos', site.seo.photos.title));

export const notFoundGraph = () => graph(page('/404', site.seo.notFound.title));

export const projectsGraph = () =>
  graph(
    ...subpage('/projects/', 'Projects', site.seo.projects.title),
    ...projects.builds.map((b) => {
      const github = !isTbc(b.link) && b.link.href.includes('github.com');
      return {
        '@type': github ? 'SoftwareSourceCode' : 'CreativeWork',
        '@id': `${ORIGIN}/projects/#${b.key}`,
        name: b.name,
        description: b.what,
        author: { '@id': PERSON_ID },
        ...(isTbc(b.link) ? {} : { url: b.link.href }),
        ...(github && !isTbc(b.link) ? { codeRepository: b.link.href } : {}),
      };
    }),
  );
