// Copies the hero film and the movie posters from the design handoff into .media/ (git-ignored).
// .media/ stands in for the R2 media domain during local development. No photographs are copied.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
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
