// Fails if a banned string appears in src/ or in the built site. Usage: node tools/guards/banned-strings.mjs [buildDir=dist]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// "Searchroot" was a transcription error for SurgeGrowth; the table toggles were removed by design.
const BANNED = ['Searchroot', 'Show as a table'];
const TEXT = /\.(astro|ts|mjs|js|json|css|md|html|txt|xml|svg)$/i;
const buildDir = process.argv[2] ?? 'dist';

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const files = ['src', buildDir].filter((d) => existsSync(d)).flatMap(walk).filter((f) => TEXT.test(f));

const hits = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8').toLowerCase();
  for (const s of BANNED) if (text.includes(s.toLowerCase())) hits.push(`${file}: "${s}"`);
}
if (hits.length) {
  console.error(`banned-strings: ${hits.length} hit(s)`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log(`banned-strings: ok (${files.length} files checked)`);
