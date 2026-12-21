// Page dates for structured data and the sitemap, read from git at build time.
import { execFileSync } from 'node:child_process';

const git = (args: string[]) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};

const BUILT = new Date().toISOString();
// a shallow clone only knows its newest commit, so a "first commit" read from it would be wrong
const fullHistory = git(['rev-parse', '--is-shallow-repository']) === 'false';

/** Last commit touching any of the paths; the build time when there is no git history to ask. */
export const lastCommit = (...paths: string[]): string => git(['log', '-1', '--format=%cI', '--', ...paths]) || BUILT;

/** The repository's first commit, or undefined when it can't be known. */
export const firstCommit = (): string | undefined =>
  (fullHistory && git(['log', '--reverse', '--format=%cI']).split('\n')[0]) || undefined;
