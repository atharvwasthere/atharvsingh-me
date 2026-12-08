import { isTbc, projects, site } from '@/content';

const ORIGIN = site.links.site;
export const PERSON_ID = `${ORIGIN}/#person`;

const sameAs = () => {
  const { github, blog, linkedin } = site.links;
  return [github, blog, ...(isTbc(linkedin) ? [] : [linkedin])];
};

const person = () => ({
  '@type': 'Person',
  '@id': PERSON_ID,
  name: site.person.name,
  url: `${ORIGIN}/`,
  description: site.person.description,
  jobTitle: site.person.role,
  address: { '@type': 'PostalAddress', addressLocality: 'Bangalore', addressCountry: 'IN' },
  worksFor: { '@type': 'Organization', name: site.person.employer },
  alumniOf: { '@type': 'CollegeOrUniversity', name: site.alumniOf },
  knowsAbout: site.knowsAbout,
  sameAs: sameAs(),
});

const page = (path: string, name: string) => ({
  '@type': 'WebPage',
  '@id': `${ORIGIN}${path}#page`,
  url: `${ORIGIN}${path}`,
  name,
  about: { '@id': PERSON_ID },
});

export const homeGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'ProfilePage', '@id': `${ORIGIN}/#page`, url: `${ORIGIN}/`, name: site.person.name, mainEntity: { '@id': PERSON_ID } },
    person(),
  ],
});

export const workGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [page('/work/', `${site.person.name}, the 60-second version`), person()],
});

export const workingWithMeGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [page('/working-with-me/', site.seo.workingWithMe.title)],
});

export const notFoundGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [page('/404', site.seo.notFound.title)],
});

export const photosGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [page('/photos/', site.seo.photos.title)],
});

export const projectsGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    page('/projects/', site.seo.projects.title),
    ...projects.builds.map((b) => ({
      '@type': isTbc(b.link) || !b.link.href.includes('github.com') ? 'CreativeWork' : 'SoftwareSourceCode',
      '@id': `${ORIGIN}/projects/#${b.key}`,
      name: b.name,
      description: b.what,
      author: { '@id': PERSON_ID },
      ...(isTbc(b.link) ? {} : { url: b.link.href }),
    })),
  ],
});
