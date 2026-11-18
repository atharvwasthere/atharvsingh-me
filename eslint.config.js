import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';

export default [
  { ignores: ['dist', '.astro', 'handoff', 'node_modules', '.media', 'test-results'] },
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
];
