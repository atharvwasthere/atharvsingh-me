// After a deploy, tell IndexNow (Bing, Yandex, Seznam, Naver) every URL in the sitemap. Never fails the deploy.
import { readFileSync } from 'node:fs';

const HOST = 'atharvsingh.me';
const key = process.env.INDEXNOW_KEY;

try {
  if (!key) throw new Error('INDEXNOW_KEY is not set; skipping');
  const urlList = [...readFileSync('dist/sitemap-0.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList }),
    signal: AbortSignal.timeout(15_000),
  });
  console.log(`indexnow: ${res.status} for ${urlList.length} urls`);
} catch (e) {
  console.log(`indexnow: ${e instanceof Error ? e.message : e}`);
}
