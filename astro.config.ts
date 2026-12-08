import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { localMedia } from './tools/media/local-media';

export default defineConfig({
  site: 'https://atharvsingh.me',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always', format: 'directory' },
  integrations: [sitemap({ filter: (page) => !page.includes('/dev/') && !page.includes('/req/') }), localMedia()],
  vite: { build: { assetsInlineLimit: 0 } },
});
