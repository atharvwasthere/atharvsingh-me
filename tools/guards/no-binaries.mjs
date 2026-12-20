// Fails if a raster image or video is in the repo (tracked, or untracked and not ignored) or in the build output.
// Photographs, posters, stills and the hero film live on the media origin, never here. SVG is fine.
// Usage: node tools/guards/no-binaries.mjs [buildDir=dist]
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const BINARY = /\.(png|jpe?g|gif|webp|avif|heic|heif|tiff?|bmp|ico|psd|raw|cr2|nef|dng|mp4|m4v|webm|mov|avi|mkv|ogv|3gp|mp3|m4a|ogg|opus|wav)$/i;
// the two icons are drawn from favicon.svg at build time (src/pages/*.ts), never stored in git
const ALLOW = new Set(['public/favicon.svg', 'dist/favicon.ico', 'dist/apple-touch-icon.png']);
const buildDir = process.argv[2] ?? 'dist';

const repoFiles = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const builtFiles = existsSync(buildDir) ? walk(buildDir).map((p) => relative(process.cwd(), p)) : [];

const found = [...repoFiles, ...builtFiles].filter((f) => BINARY.test(f) && !ALLOW.has(f));
if (found.length) {
  console.error(`no-binaries: ${found.length} raster image or video file(s) found. Put media on the media origin instead:`);
  for (const f of found) console.error(`  ${f}`);
  process.exit(1);
}
console.log(`no-binaries: ok (${repoFiles.length} repo files, ${builtFiles.length} files in ${buildDir}/)`);
