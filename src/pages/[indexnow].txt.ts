import type { APIRoute, GetStaticPaths } from 'astro';

// IndexNow proves the site owns its key by serving it at /<key>.txt; the key comes from CI, never from git
const key = process.env.INDEXNOW_KEY ?? '';
if (key && !/^[a-zA-Z0-9-]{8,128}$/.test(key)) throw new Error('INDEXNOW_KEY must be 8–128 letters, digits or dashes');

export const getStaticPaths: GetStaticPaths = () => (key ? [{ params: { indexnow: key } }] : []);

export const GET: APIRoute = () => new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
