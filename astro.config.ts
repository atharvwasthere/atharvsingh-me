import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { localMedia } from './tools/media/local-media';
import { githubCalendar } from './tools/github/calendar';
import { pageWeight } from './tools/page-weight';

export default defineConfig({
  site: 'https://atharvsingh.me',
  // Built pages live at slash URLs and the edge redirects /work to /work/. In dev, 'always' would show Astro's
  // warning page for /work and /a instead of the page or the site's 404, so dev matches either form.
  trailingSlash: process.argv.includes('dev') ? 'ignore' : 'always',
  build: { inlineStylesheets: 'always', format: 'directory' },
  integrations: [sitemap({ filter: (page) => !page.includes('/dev/') && !page.includes('/req/') }), localMedia(), githubCalendar({ login: 'atharvwasthere' }), pageWeight()],
  vite: { build: { assetsInlineLimit: 0 } },
});
