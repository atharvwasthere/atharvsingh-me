// Copies the hero film, the movie posters and the motion lab drawings from the design handoff into .media/ (git-ignored).
// .media/ stands in for the R2 media domain during local development. Photos are copied only with --photos.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const root = process.cwd();
const source = join(root, 'handoff/portfolio-handoff/assets');
if (!existsSync(source)) {
  console.error('handoff/portfolio-handoff/assets not found: extract the handoff bundle first.');
  process.exit(1);
}

const copy = (from, to, keep) => {
  mkdirSync(join(root, '.media', to), { recursive: true });
  let count = 0;
  for (const name of readdirSync(join(source, from))) {
    if (!keep(name)) continue;
    cpSync(join(source, from, name), join(root, '.media', to, name));
    count += 1;
  }
  console.log(`${to}: ${count} files`);
};

copy('video', 'video', (name) => /^(gg-|poster-).+\.(webm|mp4|webp)$/.test(name));
copy('posters', 'posters', (name) => name.endsWith('.webp'));

// The /photos footer clip and its poster, saved from the canvas into handoff/photos-day/.
const day = join(root, 'handoff/photos-day');
if (existsSync(day)) for (const name of readdirSync(day)) cpSync(join(day, name), join(root, '.media/video', name));
else console.log('handoff/photos-day not found: the /photos beach clip stays missing.');

// Motion lab drawings (footer ghats, scooter statue), saved from the lab artifact into handoff/motion-lab/.
const lab = join(root, 'handoff/motion-lab');
if (existsSync(lab)) {
  mkdirSync(join(root, '.media/site'), { recursive: true });
  for (const name of readdirSync(lab)) cpSync(join(lab, name), join(root, '.media/site', name));
  console.log(`site: ${readdirSync(lab).length} files`);
} else console.log('handoff/motion-lab not found: footer and scooter drawings stay missing.');

// Per-page footer pictures (forge, moai, Lal Chowk), saved from the canvas "Footers" boards into handoff/footers/.
const footers = join(root, 'handoff/footers');
if (existsSync(footers)) {
  mkdirSync(join(root, '.media/site'), { recursive: true });
  for (const name of readdirSync(footers)) cpSync(join(footers, name), join(root, '.media/site', name));
  console.log(`footers: ${readdirSync(footers).length} files`);
} else console.log('handoff/footers not found: the /work, /working-with-me and /projects footer pictures stay missing.');

// The /req/ film's plates (picture + mixed sound) and poster, saved in handoff/req-film/. Its _old/ folder is skipped.
const reqFilm = join(root, 'handoff/req-film');
if (existsSync(reqFilm)) {
  mkdirSync(join(root, '.media/req'), { recursive: true });
  const files = readdirSync(reqFilm, { withFileTypes: true }).filter((f) => f.isFile());
  for (const { name } of files) cpSync(join(reqFilm, name), join(root, '.media/req', name));
  console.log(`req: ${files.length} files`);
} else console.log('handoff/req-film not found: the /req/ film stays missing.');

// The /working-with-me wall's pictures, saved in handoff/wall/a/, at the widths their srcsets name.
// fafo.webp is registry photo d1577e56, so it goes through the photo pipeline instead.
const wall = join(root, 'handoff/wall/a');
if (existsSync(wall)) {
  const out = join(root, '.media/site/wall');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const widthOf = (file) =>
    Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
  // ffmpeg scales; cwebp encodes, keeping the stamp's alpha. The stamp (an engraving WebP keeps near 250 KB) also gets AVIF
  // at q45, which side by side at 1:1 is hard to tell from the already soft source.
  const encode = (src, filter, to, avif) => {
    const png = join(tmpdir(), 'wall-encode.png');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-vf', filter, png]);
    execFileSync('cwebp', ['-quiet', '-q', '80', '-metadata', 'none', png, '-o', `${to}.webp`]);
    if (avif) execFileSync('avifenc', ['-q', '45', '-s', '6', '-y', '420', '-j', '2', '--ignore-exif', '--ignore-xmp', '--ignore-icc', png, `${to}.avif`], { stdio: 'ignore' });
    rmSync(png);
  };
  const names = readdirSync(wall).filter((name) => name.endsWith('.webp') && name !== 'fafo.webp');
  for (const name of names) {
    const src = join(wall, name);
    const base = name.replace(/\.webp$/, '');
    const width = widthOf(src);
    // smaller widths only where they save real bytes; at the source width, the handoff file when re-encoding would grow it
    const avif = base === 'stamp';
    // the stamp shows at most 330 px wide, so 600 covers it at 1.75x
    const widths = base === 'stamp' ? [480, 600] : [480, 800, 1280];
    for (const w of widths.filter((w) => w <= width * 0.85)) encode(src, `scale=${w}:-2:flags=lanczos`, join(out, `${base}-${w}`), avif);
    const full = join(out, `${base}-${width}`);
    encode(src, 'null', full, avif);
    if (statSync(`${full}.webp`).size > statSync(src).size) cpSync(src, `${full}.webp`);
  }
  // the hero is composed by tools/media/compose-hero.py: a 16:9 frame, and a 1:2 one for phones; it is the page's LCP, so AVIF too
  const hero = join(root, 'handoff/wall/hero');
  if (existsSync(hero)) {
    for (const w of [800, 1280, 1600, 2396]) encode(join(hero, 'kittyhawk.png'), `scale=${w}:-2:flags=lanczos`, join(out, `kittyhawk-${w}`), true);
    for (const w of [480, 750, 1080]) encode(join(hero, 'kittyhawk-m.png'), `scale=${w}:-2:flags=lanczos`, join(out, `kittyhawk-m-${w}`), true);
  } else console.log('handoff/wall/hero not found: run tools/media/compose-hero.py for the /working-with-me hero.');
  console.log(`wall: ${names.length} pictures`);
} else console.log('handoff/wall not found: the /working-with-me wall pictures stay missing.');

// Photos only when asked (`npm run media:local -- --photos`): handoff copies for local preview behind PUBLIC_PHOTOS=local.
if (process.argv.includes('--photos')) {
  const handoff = join(root, 'handoff/portfolio-handoff');
  const frames = readdirSync(join(source, 'frames'));
  // the handoff saved this one under its quote's name, not its id
  const named = { 'x-96561983': 'r7/img/r7/tell-me-about-the-time-when-timing-has-b.webp' };
  const find = (id) => {
    const bare = id.replace(/^f-/, '');
    const firstFrame = frames.find((name) => name.startsWith(`${bare}_f1_`));
    return [
      named[id],
      `assets/photos/${id}.webp`,
      `r7/img/r7/${id}.webp`,
      `r7/img/r7/${id}-f.webp`,
      `r7/img/${id}.webp`,
      `assets/frames/${bare}.webp`,
      firstFrame && `assets/frames/${firstFrame}`,
    ]
      .filter(Boolean)
      .map((rel) => join(handoff, rel))
      .find((file) => existsSync(file));
  };
  // Photos added after the handoff come from the photo library: its web copy, else the original made web-sized.
  const library = process.env.PHOTO_LIBRARY ?? join(homedir(), 'Downloads/photo-library');
  const originals = existsSync(join(library, 'originals'))
    ? readdirSync(join(library, 'originals'), { recursive: true }).map(String)
    : [];
  const fromLibrary = (id, to) => {
    const web = [`web/${id}.webp`, `web/lab2/${id}-1600.webp`].map((rel) => join(library, rel)).find(existsSync);
    if (web) return cpSync(web, to), true;
    const original = originals.find((rel) => rel.endsWith(`_${id}.jpg`));
    if (!original) return false;
    // ffmpeg applies the EXIF orientation while scaling; cwebp then encodes, since this ffmpeg has no WebP encoder
    const png = join(tmpdir(), `${id}.png`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(library, 'originals', original), '-vf', "scale='if(gt(iw,ih),1400,-2)':'if(gt(iw,ih),-2,1400)'", png]);
    execFileSync('cwebp', ['-quiet', '-q', '80', png, '-o', to]);
    rmSync(png);
    return true;
  };
  const registry = JSON.parse(readFileSync(join(root, 'src/content/photos/registry.json'), 'utf8'));
  mkdirSync(join(root, '.media/photos'), { recursive: true });
  const missing = [];
  for (const { id } of registry) {
    const file = find(id);
    const to = join(root, '.media/photos', `${id}.webp`);
    if (file) cpSync(file, to);
    else if (!fromLibrary(id, to)) missing.push(id);
  }
  console.log(`photos: ${registry.length - missing.length} of ${registry.length}`);
  if (missing.length) console.log(`not in the handoff, left as placeholders: ${missing.join(', ')}`);
}
