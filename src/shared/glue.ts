const NB = '\u00a0';
const MON = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
const UNIT = '(?:ms|s|min|minutes|h|hours?|days?|KB|MB|GB|TB|files|tests|lines|PRs)';

/** Non-breaking spaces where a line break would split one reading unit: a date, a number and its unit, an arrow, "10 of 13". */
export const glue = (s: string) =>
  s
    .replace(new RegExp(`(\\d) (?=${MON}\\b)`, 'g'), `$1${NB}`)
    .replace(new RegExp(`\\b(${MON}) (?=\\d{4}\\b)`, 'g'), `$1${NB}`)
    .replace(new RegExp(`(\\d) (?=${UNIT}\\b)`, 'g'), `$1${NB}`)
    .replace(/(\d) of (?=\d)/g, `$1${NB}of${NB}`)
    .replace(/ → /g, `${NB}→${NB}`)
    .replace(/ (?=['’]\d\d\b)/g, NB);
