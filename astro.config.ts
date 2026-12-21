import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { localMedia } from './tools/media/local-media';
import { githubCalendar } from './tools/github/calendar';
import { readFileSync } from 'node:fs';
import { lastCommit } from './src/shared/git-dates';

// a page's lastmod: the last commit to its page file, the features it imports (not the shared seo/site ones) or the content data
const lastmod = (url: string) => {
  const route = new URL(url).pathname.replace(/^\/|\/$/g, '') || 'index';
  const file = `src/pages/${route}.astro`;
  const features = [...new Set(readFileSync(file, 'utf8').match(/@\/features\/[\w-]+/g) ?? [])]
    .filter((f) => !/\/(seo|site)$/.test(f))
    .map((f) => f.replace('@/', 'src/'));
  return lastCommit(file, ...features, 'src/content/data');
};

export default defineConfig({
  site: 'https://atharvsingh.me',
  // Built pages live at slash URLs and the edge redirects /work to /work/. In dev, 'always' would show Astro's
  // warning page for /work and /a instead of the page or the site's 404, so dev matches either form.
  trailingSlash: process.argv.includes('dev') ? 'ignore' : 'always',
  build: { inlineStylesheets: 'always', format: 'directory' },
  integrations: [sitemap({ filter: (page) => !page.includes('/dev/') && !page.includes('/req/'), serialize: (item) => ({ ...item, lastmod: lastmod(item.url) }) }), localMedia(), githubCalendar({ login: 'atharvwasthere' })],
  vite: { build: { assetsInlineLimit: 0 } },
});
