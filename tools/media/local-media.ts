import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import type { AstroIntegration } from 'astro';

const TYPES: Record<string, string> = {
  '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.mp4': 'video/mp4', '.webm': 'video/webm',
};

// Local stand-in for the R2 media domain: serves the git-ignored .media/ folder at /__media/ in dev.
export const localMedia = (): AstroIntegration => ({
  name: 'local-media',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use('/__media', (req, res, next) => {
        const rel = normalize(decodeURIComponent((req.url ?? '').split('?')[0] ?? '')).replace(/^(\.\.[/\\])+/, '');
        const file = join(process.cwd(), '.media', rel);
        if (!existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
        res.setHeader('Accept-Ranges', 'bytes');
        createReadStream(file).pipe(res);
      });
    },
  },
});
