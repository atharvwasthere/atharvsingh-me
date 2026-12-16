// Turns the photo library into the site's AVIF + WebP ladders under .media/photos/<id>/<hash>/ (the R2 layout).
// `node tools/media/ingest.mjs [--only id,id]` processes locally; `--force` re-encodes existing hashes (the hash ignores encoder settings); `--upload` pushes ingest.json's files to R2
// and then fills the registry. Uploads skip every file already on R2: listed in .media/photos/uploaded.json, or answering 200 on the CDN (paths carry the
// content hash, so a path that exists is byte-for-byte the same file); `--upload --all` sends everything again and rebuilds that list. Needs ffmpeg, cwebp, webpmux, avifenc, avifdec and swiftc.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = process.cwd();
const photosDir = join(root, '.media/photos');
const ingestFile = join(photosDir, 'ingest.json');
const uploadedFile = join(photosDir, 'uploaded.json');
const registryFile = join(root, 'src/content/photos/registry.json');
const library = process.env.PHOTO_LIBRARY ?? join(homedir(), 'Downloads/photo-library');
const BUCKET = 'portfolio-assets';
const CDN = 'https://cdn.atharvsingh.me';
const WIDTHS = [480, 700, 1000, 1600, 2400];
const CRISP_COOL =
  "curves=all='0/0 0.25/0.215 0.75/0.785 1/1',colorbalance=bs=0.04:bm=0.015:rh=-0.02,eq=saturation=1.04";
const skipNote = (id) => `${id}: no original and no local copy, left as a placeholder`;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;

const pool = async (items, limit, fn) => {
  const queue = [...items];
  const results = [];
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length) {
        const item = queue.shift();
        results.push(await fn(item));
      }
    }),
  );
  return results;
};

const readCsv = (text) => {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c !== '\r') field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
};

const upload = async () => {
  if (!existsSync(ingestFile)) throw new Error('.media/photos/ingest.json not found: run media:ingest first.');
  const entries = JSON.parse(readFileSync(ingestFile, 'utf8'));
  const all = entries.flatMap((e) =>
    readdirSync(join(root, '.media', e.key, e.hash)).map((name) => ({ path: `${e.key}/${e.hash}/${name}`, name })),
  );
  // what is already on R2; a path names its content (key/hash/file), so a listed path never needs sending again
  const done = new Set(!flag('--all') && existsSync(uploadedFile) ? JSON.parse(readFileSync(uploadedFile, 'utf8')) : []);
  const save = () => writeFileSync(uploadedFile, `${JSON.stringify([...done].sort(), null, 2)}\n`);
  // anything not on the list yet: ask the CDN first, so files uploaded before the list existed are not sent again
  const unknown = all.filter((j) => !done.has(j.path));
  if (!flag('--all'))
    await pool(unknown, 16, async ({ path }) => {
      const res = await fetch(`${CDN}/${path}`, { method: 'HEAD' }).catch(() => null);
      if (res?.ok) done.add(path);
    });
  save();
  const jobs = all.filter((j) => !done.has(j.path));
  console.log(`${all.length - jobs.length} already on R2, ${jobs.length} to send.`);
  const failed = [];
  await pool(jobs, 6, async ({ path }) => {
    const type = path.endsWith('.avif') ? 'image/avif' : 'image/webp';
    try {
      await run(
        'npx',
        ['-y', 'wrangler@4', 'r2', 'object', 'put', `${BUCKET}/${path}`, '--file', join(root, '.media', path), '--content-type', type, '--cache-control', 'public, max-age=31536000, immutable', '--remote'],
        { env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } },
      );
      done.add(path);
      save(); // after every file, so an interrupted run resumes where it stopped
      console.log(`uploaded ${path}`);
    } catch (error) {
      failed.push(path);
      console.error(`FAILED ${path}: ${error.stderr || error.message}`);
    }
  });
  if (failed.length) throw new Error(`${failed.length} uploads failed; registry.json left untouched.`);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const registry = JSON.parse(readFileSync(registryFile, 'utf8')).map((entry) => {
    const e = byId.get(entry.id);
    if (!e) return entry;
    const { id, ...rest } = entry;
    delete rest.key;
    return { id, key: e.key, hash: e.hash, widths: e.widths, ...rest, width: e.width, height: e.height, colour: e.colour, luminance: e.luminance };
  });
  writeFileSync(registryFile, `${JSON.stringify(registry, null, 2)}\n`);
  save();
  console.log(`uploaded ${jobs.length} files (${all.length - jobs.length} skipped); registry.json updated for ${entries.length} photos.`);
};

if (flag('--upload')) {
  await upload();
  process.exit(0);
}

const manifest = new Map(readCsv(readFileSync(join(library, 'manifest.csv'), 'utf8')).map((r) => [r.id, r]));
const registry = JSON.parse(readFileSync(registryFile, 'utf8'));

// originals live in subfolders too (originals/added-2026-12/), some named <slug>_<id>.jpg
const originals = readdirSync(join(library, 'originals'), { recursive: true }).map(String);
const namedOriginal = (id) => originals.find((n) => n.endsWith(`_${id}.jpg`));

// Returns { path, seek, label } or null when the photo has no usable source.
const resolveSource = (id) => {
  const frame = id.match(/^f-([0-9a-f]+)_f\d+_t([\d.]+)s/);
  const row = manifest.get(frame ? frame[1] : id) ?? null;
  const rel = row && existsSync(join(library, 'originals', row.filename)) ? row.filename : namedOriginal(id);
  if (rel) return { path: join(library, 'originals', rel), seek: frame ? frame[2] : null, label: `originals/${rel}${frame ? ` @${frame[2]}s` : ''}`, row };
  // no original (supplied images, crops made in the handoff): the best local copy is the source
  const local = join(photosDir, `${id}.webp`);
  return existsSync(local) ? { path: local, label: `.media/photos/${id}.webp (no original)`, row } : null;
};

let peopleBinary;
const people = () => {
  peopleBinary ??= (async () => {
    const cache = join(root, '.media/.cache');
    const bin = join(cache, 'people');
    const src = join(root, 'tools/media/people.swift');
    if (!existsSync(bin) || statSync(bin).mtimeMs < statSync(src).mtimeMs) {
      mkdirSync(cache, { recursive: true });
      await run('swiftc', ['-O', src, '-o', bin]);
    }
    return bin;
  })();
  return peopleBinary;
};

const detectPerson = async (id, png) => {
  const bin = await people();
  const child = run(bin, [], { encoding: 'utf8' });
  child.child.stdin.end(`${id}\t${png}\n`);
  const [, faces, , biggest] = (await child).stdout.trim().split('\t');
  const f = Number(faces);
  const b = Number(biggest);
  return (f > 0 && b >= 0.35) || b >= 0.45;
};

const decideLook = async (photo, source, png) => {
  if (photo.look) return { look: photo.look, reason: 'set in the registry' };
  if (photo.sections.includes('Quotes')) return { look: 'as-shot', reason: 'quote still' };
  if (photo.id.startsWith('x-')) return { look: 'as-shot', reason: 'not a camera photo (x- id)' };
  if (source.row?.source === 'screenshot') return { look: 'as-shot', reason: 'screenshot' };
  if (source.row?.source === 'likely-ai-generated') return { look: 'as-shot', reason: 'likely AI-generated' };
  if (await detectPerson(photo.id, png)) return { look: 'as-shot', reason: 'person is the subject' };
  return { look: 'crisp-cool', reason: 'scene' };
};

const ffmpeg = (inputArgs, out, vf) =>
  run('ffmpeg', ['-v', 'error', '-y', ...inputArgs, '-frames:v', '1', '-map_metadata', '-1', '-fflags', '+bitexact', '-vf', vf, out]);

const stats = async (png) => {
  const { stdout } = await run('ffmpeg', ['-v', 'error', '-i', png, '-vf', 'scale=64:64:flags=area,format=rgb24', '-f', 'rawvideo', '-'], { encoding: 'buffer', maxBuffer: 1 << 20 });
  let r = 0;
  let g = 0;
  let b = 0;
  let luma = 0;
  const n = stdout.length / 3;
  for (let i = 0; i < stdout.length; i += 3) {
    r += stdout[i];
    g += stdout[i + 1];
    b += stdout[i + 2];
    luma += 0.2126 * stdout[i] + 0.7152 * stdout[i + 1] + 0.0722 * stdout[i + 2];
  }
  const hex = [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
  return { colour: `#${hex}`, luminance: Number((luma / n / 255).toFixed(3)) };
};

const hasMetadata = async (file) => {
  const bytes = readFileSync(file).toString('latin1');
  if (/Exif\0|<x:xmpmeta|ns\.adobe\.com|GPSLatitude|GPSLongitude/.test(bytes)) return 'EXIF/XMP/GPS bytes';
  if (file.endsWith('.webp')) {
    const { stdout } = await run('webpmux', ['-info', file]);
    if (/EXIF|XMP|ICCP/i.test(stdout)) return `webpmux: ${stdout.match(/EXIF|XMP|ICCP/i)[0]}`;
  } else {
    const { stdout, stderr } = await run('avifdec', ['--info', file]);
    const hit = `${stdout}${stderr}`.match(/(ICC Profile|XMP Metadata|Exif Metadata)\s*:\s*(?!Absent)\S+/);
    if (hit) return `avifdec: ${hit[0]}`;
  }
  return null;
};

const processPhoto = async (photo) => {
  const started = Date.now();
  const source = resolveSource(photo.id);
  if (!source) return { skipped: skipNote(photo.id) };
  const tmp = mkdtempSync(join(tmpdir(), `ingest-${photo.id}-`));
  try {
    const input = source.seek ? ['-ss', source.seek, '-i', source.path] : ['-i', source.path];
    const raw = join(tmp, 'raw.png');
    await ffmpeg(input, raw, 'format=rgb48le');
    const { look, reason } = await decideLook(photo, source, raw);
    const full = join(tmp, 'full.png');
    await ffmpeg(['-i', raw], full, look === 'crisp-cool' ? `${CRISP_COOL},format=rgb48le` : 'format=rgb48le');
    const bytes = readFileSync(full);
    const hash = createHash('sha256').update(bytes).update(look).digest('hex').slice(0, 10);
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    const widths = width < WIDTHS[0] ? [width] : WIDTHS.filter((w) => w <= width);
    const key = `photos/${photo.id}`;
    const outDir = join(root, '.media', key, hash);
    mkdirSync(outDir, { recursive: true });
    for (const w of widths) {
      const avif = join(outDir, `w${w}.avif`);
      const webp = join(outDir, `w${w}.webp`);
      if (!flag('--force') && existsSync(avif) && existsSync(webp)) continue;
      const step = join(tmp, `w${w}.png`);
      await ffmpeg(['-i', full], step, w === width ? 'format=rgb24' : `scale=${w}:-1:flags=lanczos+accurate_rnd+full_chroma_int,format=rgb24`);
      await run('cwebp', ['-quiet', '-q', '80', '-metadata', 'none', step, '-o', webp]);
      await run('avifenc', ['-q', '60', '-s', '6', '-y', '420', '-j', '2', '--ignore-exif', '--ignore-xmp', '--ignore-icc', step, avif]);
    }
    const files = widths.flatMap((w) => [`w${w}.avif`, `w${w}.webp`]);
    for (const name of files) {
      const hit = await hasMetadata(join(outDir, name));
      if (hit) throw new Error(`metadata found in ${join(outDir, name)} (${hit})`);
    }
    const sizes = (ext) => widths.reduce((sum, w) => sum + statSync(join(outDir, `w${w}.${ext}`)).size, 0);
    return {
      entry: { id: photo.id, look, reason, source: source.label, key, hash, width, height, widths, ...(await stats(full)) },
      avifBytes: sizes('avif'),
      webpBytes: sizes('webp'),
      ms: Date.now() - started,
    };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
};

const selected = only ? registry.filter((p) => only.includes(p.id)) : registry;
const missing = (only ?? []).filter((id) => !registry.some((p) => p.id === id));
if (missing.length) throw new Error(`not in the registry: ${missing.join(', ')}`);

const started = Date.now();
const results = await pool(selected, 4, async (photo) => {
  const result = await processPhoto(photo);
  if (result.entry) console.log(`${photo.id}\t${result.entry.look}\t(${result.entry.reason})\t${result.entry.width}x${result.entry.height}\tw${result.entry.widths.join(',')}\tavif ${result.avifBytes}\twebp ${result.webpBytes}\t${result.ms}ms`);
  return result;
});

const skipped = results.filter((r) => r.skipped).map((r) => r.skipped);
for (const note of skipped) console.log(note);

const previous = existsSync(ingestFile) ? JSON.parse(readFileSync(ingestFile, 'utf8')) : [];
const fresh = new Map(results.filter((r) => r.entry).map((r) => [r.entry.id, r.entry]));
const order = new Map(registry.map((p, i) => [p.id, i]));
const entries = [...previous.filter((e) => !fresh.has(e.id)), ...fresh.values()].sort((a, b) => order.get(a.id) - order.get(b.id));
mkdirSync(photosDir, { recursive: true });
writeFileSync(ingestFile, `${JSON.stringify(entries, null, 2)}\n`);

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const cards = entries
  .map((e) => `<figure><img src="${relative(photosDir, join(root, '.media', e.key, e.hash, `w${e.widths.includes(700) ? 700 : e.widths[0]}.webp`))}" alt="${esc(e.id)}" loading="lazy"><figcaption><b>${esc(e.id)}</b><br>${e.look}: ${esc(e.reason)}</figcaption></figure>`)
  .join('\n');
writeFileSync(
  join(photosDir, 'ingest-preview.html'),
  `<!doctype html><meta charset="utf-8"><title>Photo ingest preview</title>
<style>body{font:14px system-ui;margin:16px;background:#222;color:#eee}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}figure{margin:0}img{width:100%;display:block;background:#444}figcaption{padding:4px 0}</style>
<h1>${entries.length} photos</h1><main>\n${cards}\n</main><h2>Skipped</h2><ul>${skipped.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>\n`,
);
const done = results.filter((r) => r.entry);
console.log(`${done.length} processed, ${results.length - done.length} skipped, ${((Date.now() - started) / 1000).toFixed(1)}s total. Preview: .media/photos/ingest-preview.html`);
