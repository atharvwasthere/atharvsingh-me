// Serves the production build the way the real edge will: brotli, immutable caching for hashed
// assets, revalidation for HTML. /__media/ maps to the git-ignored .media/ folder (the local
// stand-in for the R2 media domain). Usage: node tools/serve-dist.mjs [dir] [port]
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

const dir = join(process.cwd(), process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? process.env.PORT ?? 4321);
const media = join(process.cwd(), '.media');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.avif': 'image/avif',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm',
};
const TEXT = new Set(['.html', '.js', '.css', '.json', '.xml', '.txt', '.svg']);
const IMMUTABLE = 'public, max-age=31536000, immutable';
const cache = new Map();

const resolve = (path) => {
  const clean = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '');
  if (clean.startsWith('/__media/')) return { file: join(media, clean.slice('/__media/'.length)), immutable: true };
  let file = join(dir, clean);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  return { file, immutable: clean.startsWith('/_astro/') };
};

createServer((req, res) => {
  const [path = '/', query] = (req.url ?? '/').split('?');
  // like Cloudflare's assets: a page path without its slash is redirected, anything unknown gets 404.html
  if (!path.endsWith('/') && !extname(path) && existsSync(join(dir, path, 'index.html'))) {
    res.writeHead(307, { Location: `${path}/${query ? `?${query}` : ''}` }).end();
    return;
  }
  const { file, immutable } = resolve(path);
  if (!existsSync(file) || !statSync(file).isFile()) {
    const page = join(dir, '404.html');
    if (path.startsWith('/__media/') || !existsSync(page)) res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
    else res.writeHead(404, { 'Content-Type': TYPES['.html'] }).end(readFileSync(page));
    return;
  }
  const ext = extname(file);
  const headers = {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': immutable ? IMMUTABLE : 'public, max-age=0, must-revalidate',
  };
  if (TEXT.has(ext) && String(req.headers['accept-encoding']).includes('br')) {
    if (!cache.has(file)) {
      cache.set(file, brotliCompressSync(readFileSync(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
    }
    res.writeHead(200, { ...headers, 'Content-Encoding': 'br', Vary: 'Accept-Encoding' }).end(cache.get(file));
    return;
  }
  const size = statSync(file).size;
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Length': size });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Serving ${dir} at http://127.0.0.1:${port}`));
