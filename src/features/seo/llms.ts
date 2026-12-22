import { howIWork, isTbc, papers, projects, site, work, writing } from '@/content';
import { mediaUrl } from '@/shared/media';

const ORIGIN = site.links.site;
const url = (path: string) => `${ORIGIN}${path}`;
const lines = (...parts: Array<string | false | undefined>) => parts.filter((p) => p !== false && p !== undefined).join('\n');

const { person } = site;
const before = work.employers.filter((e) => e.name !== person.employer);
const education = work.page.education;
// /work tells the items in page.cases as drawn cases (#case-<key>) and lists the rest under their employer (#<key>)
const workAnchor = (key: string) => (work.page.cases.includes(key) ? `case-${key}` : key);

const pages = [
  { title: 'Home', path: '/', description: site.seo.home.description },
  { title: 'Work, the 60-second version (for recruiters)', path: '/work/', description: site.seo.work.description },
  { title: site.seo.workingWithMe.title, path: '/working-with-me/', description: site.seo.workingWithMe.description },
  { title: 'Projects', path: '/projects/', description: site.seo.projects.description },
  { title: 'Photos', path: '/photos/', description: site.seo.photos.description },
];

const intro = () =>
  lines(
    `# ${person.name}`,
    '',
    `> ${person.role} at ${person.employer}, ${person.city}. ${person.description}`,
    '',
    '## Facts',
    '',
    `- ${person.name} is a ${person.role} at ${person.employer}, since ${person.since}.`,
    ...before.map((e) => `- Before ${person.employer}: ${isTbc(e.pageRole) ? e.role : e.pageRole} at ${e.name}.`),
    `- He lives in ${person.city}, India, and is from ${person.home}.`,
    `- He studied${isTbc(education.degree) ? '' : ` ${education.degree}`} at ${education.school} (${education.years}).`,
    `- What he works on: ${site.knowsAbout.join(', ')}.`,
    `- Read more: ${url('/')} (this site), ${site.links.blog} (his blog) and ${site.links.github} (his code).`,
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
        ? e.items.map((i) => `- [${i.title}](${url(`/work/#${workAnchor(i.key)}`)})${i.metric ? ` (${i.metric})` : ''}: ${i.detail}`)
        : [...e.homeBullets, ...(e.homeMore ?? [])].map((b) => `- ${b.text}`)),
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
    ...(detail ? ['', 'Earlier projects:', ...projects.earlier.map((p) => `- ${p.href ? `[${p.name}](${p.href})` : p.name}: ${p.what}`)] : []),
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
      return isTbc(value) ? [] : [`- ${k}: ${k === 'resume' ? mediaUrl(value) : value}`];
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
    ...work.page.results.map((r) => `- ${r.what} (${r.where}): ${r.before ? `${r.before} → ` : ''}${r.after}; ${r.context}`),
    '',
    employers(true),
    '',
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
    // the beliefs have no anchors of their own, so each links to the page
    ...howIWork.ledger.rows.map((r) => `- [${r.stance}](${url('/working-with-me/')})`),
    '',
    writingList(),
    '',
    links(),
    '',
  );
