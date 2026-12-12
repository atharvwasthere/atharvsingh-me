import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { localMedia } from './tools/media/local-media';
import { githubCalendar } from './tools/github/calendar';

export default defineConfig({
  site: 'https://atharvsingh.me',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always', format: 'directory' },
  integrations: [sitemap({ filter: (page) => !page.includes('/dev/') && !page.includes('/req/') }), localMedia(), githubCalendar({ login: 'atharvwasthere' })],
  vite: { build: { assetsInlineLimit: 0 } },
});
