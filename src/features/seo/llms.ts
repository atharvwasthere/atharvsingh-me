import { howIWork, isTbc, papers, projects, site, work, writing } from '@/content';

const ORIGIN = site.links.site;
const url = (path: string) => `${ORIGIN}${path}`;
const lines = (...parts: Array<string | false | undefined>) => parts.filter((p) => p !== false && p !== undefined).join('\n');

const { person } = site;
const before = work.employers.filter((e) => e.name !== person.employer);
const education = work.page.education;

const pages = [
  { title: 'Home', path: '/', description: site.seo.home.description },
  { title: 'Work, the 60-second version (for recruiters)', path: '/work/', description: site.seo.work.description },
  { title: site.seo.workingWithMe.title, path: '/working-with-me/', description: site.seo.workingWithMe.description },
  { title: 'Projects', path: '/projects/', description: site.seo.projects.description },
];

const intro = () =>
  lines(
    `# ${person.name}`,
    '',
    `> ${person.role} at ${person.employer}, ${person.city}. ${person.description}`,
    '',
    `${person.name} is based in ${person.city}, from ${person.home}. ${person.role} at ${person.employer} since ${person.since}.${before.map((e) => ` Before that: ${e.role.toLowerCase()} at ${e.name}.`).join('')} Studied at ${education.school} (${education.years}). Works with ${site.knowsAbout.join(', ')}.`,
  );

const pageList = () => lines('## Pages', '', ...pages.map((p) => `- [${p.title}](${url(p.path)}): ${p.description}`));

const employers = (detail: boolean) =>
  lines(
    '## Work',
    '',
    ...work.employers.flatMap((e) => [
      `### ${e.name}`,
      '',
      isTbc(e.pageRole) ? e.pageWhat : `${e.pageRole}. ${e.pageWhat}`,
      '',
      ...(detail
        ? e.items.map((i) => `- [${i.title}](${url(`/work/#${i.key}`)})${i.metric ? ` (${i.metric})` : ''}: ${i.detail}`)
        : e.homeBullets.map((b) => `- ${b.text}`)),
      '',
    ]),
  ).trimEnd();

const builds = (detail: boolean) =>
  lines(
    '## Projects',
    '',
    ...projects.builds.flatMap((b) => [
      `- [${b.name}](${url(`/projects/#${b.key}`)}): ${b.what}${isTbc(b.link) ? '' : ` ${b.link.href}`}`,
      // facts that link elsewhere (people, other sites) stay on the page itself
      ...(detail ? b.facts.filter((f) => !f.link).map((f) => `  - ${f.text}`) : []),
    ]),
    ...(detail ? ['', 'Earlier projects:', ...projects.earlier.map((p) => `- [${p.name}](${p.href}): ${p.what}`)] : []),
  );

const writingList = () =>
  lines(
    '## Writing',
    '',
    `${person.short} writes on [${site.blog.name}](${site.links.blog}): “${site.blog.tagline}” Posts stay canonical there.`,
    '',
    ...writing.posts.map((p) => `- [${p.title}](${p.href}) (${p.date})`),
  );

const links = () =>
  lines(
    '## Links',
    '',
    `- GitHub: ${site.links.github}`,
    `- Blog: ${site.links.blog}`,
    ...(['linkedin', 'email', 'resume'] as const).flatMap((k) => {
      const value = site.links[k];
      return isTbc(value) ? [] : [`- ${k}: ${value}`];
    }),
  );

export const llmsTxt = (): string =>
  lines(
    intro(),
    '',
    pageList(),
    '',
    employers(false),
    '',
    builds(false),
    '',
    writingList(),
    '',
    links(),
    '',
    '## Optional',
    '',
    `- [Full version](${url('/llms-full.txt')}): every result with its numbers, each project and the paper shelf`,
    '',
  );

export const llmsFullTxt = (): string =>
  lines(
    intro(),
    '',
    pageList(),
    '',
    '## Results',
    '',
    work.page.resultsNote,
    '',
    ...work.page.results.map((r) => `- ${r.what} (${r.where}): ${r.before ? `${r.before} → ` : ''}${r.after}; ${r.context}`),
    '',
    employers(true),
    '',
    // the skills list is still unconfirmed; it joins once skillsNote is no longer tbc
    ...(isTbc(work.page.skillsNote) ? [] : ['## Skills', '', ...work.page.skills.map((s) => `- ${s.label}: ${s.items.join(', ')}`), '']),
    '## Education',
    '',
    `${education.school}, ${education.years}, CGPA ${education.cgpa}.`,
    '',
    builds(true),
    '',
    '## Paper shelf',
    '',
    projects.shelfLede,
    '',
    ...papers.papers.map((p) => `- [${p.title}](${p.url}), ${p.venue}: ${p.status}`),
    '',
    '## Working with him',
    '',
    howIWork.page.lede,
    '',
    ...howIWork.page.groups.flatMap((g) => g.questions.map((q) => `- [${q.q}](${url(`/working-with-me/#${q.id}`)})`)),
    '',
    writingList(),
    '',
    links(),
    '',
  );
