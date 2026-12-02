// ESLint scope for JavaScript that lives outside app/ and that SonarCloud analysed (sonar.sources): clinical/scripts/*.cjs.
// It reuses the locked ESLint dependencies of app/ (no new tool) and the same recommended rules as app/scripts/**/*.cjs.
// Run from the repository root: app/node_modules/.bin/eslint --config security/eslint.extra-scope.config.mjs clinical/scripts
import { createRequire } from 'node:module';

const require = createRequire(new URL('../app/package.json', import.meta.url));
const js = require('@eslint/js');
const globals = require('globals');

export default [
  {
    files: ['clinical/scripts/**/*.cjs'],
    rules: js.configs.recommended.rules,
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
];
