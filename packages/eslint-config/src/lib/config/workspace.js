import { consumerRules } from '../consumer/index.js';
import { effectRules } from '../effects/index.js';
import { noDirectErrorReporting, preferStlHooks } from '../rules/browser.js';
import { preserveErrorCause } from '../rules/error-cause.js';
import { namedProps } from '../rules/named-props.js';
import { staticLogNames } from '../rules/static-log-names.js';
import { testDiscipline } from '../rules/suite-policy.js';
import { topLevelDescribe } from '../rules/top-level-describe.js';

const testFiles = ['**/*.{spec,test,stories}.{ts,tsx,js,jsx}', '**/test-utils.tsx'];
const errors = (rules) =>
  Object.fromEntries(Object.keys(rules).map((name) => ['ermnvldmr.com/' + name, 'error']));

export const workspaceConfig = [
  {
    plugins: {
      'ermnvldmr.com': {
        rules: {
          ...consumerRules,
          ...effectRules,
          'preserve-error-cause': preserveErrorCause,
          'test-discipline': testDiscipline,
          'top-level-describe': topLevelDescribe,
          'named-props': namedProps,
          'static-log-names': staticLogNames,
          'prefer-stl-hooks': preferStlHooks,
          'no-direct-error-reporting': noDirectErrorReporting,
        },
      },
    },
  },
  { files: ['**/*.{ts,tsx,mts,cts}'], rules: { 'ermnvldmr.com/preserve-error-cause': 'error' } },
  {
    files: ['**/*.{spec,test}.{js,mjs,ts,tsx,jsx}'],
    rules: { 'ermnvldmr.com/test-discipline': 'error' },
  },
  {
    files: ['**/*.{spec,test}.{js,mjs,cjs,ts,mts,cts,tsx,jsx}'],
    rules: { 'ermnvldmr.com/top-level-describe': 'error' },
  },
  {
    files: ['{packages,services}/*/src/**/*.{js,jsx,ts,tsx}'],
    ignores: testFiles,
    rules: errors(effectRules),
  },
  {
    files: ['{packages,services}/*/src/**/*.{ts,tsx}'],
    ignores: testFiles,
    rules: { 'ermnvldmr.com/static-log-names': 'error' },
  },
  {
    files: ['{packages,services}/*/src/**/*.tsx'],
    ignores: testFiles,
    rules: { 'ermnvldmr.com/named-props': 'error' },
  },
  {
    files: ['{packages,services}/*/src/**/*.{js,jsx,ts,tsx}'],
    ignores: [...testFiles, 'packages/error/**'],
    rules: { 'ermnvldmr.com/no-direct-error-reporting': 'error' },
  },
  {
    files: ['{packages,services}/*/src/**/*.{js,jsx,ts,tsx}'],
    ignores: [...testFiles, 'packages/stl/**'],
    rules: { 'ermnvldmr.com/prefer-stl-hooks': 'error' },
  },
  {
    files: ['packages/kits/src/**/*.{jsx,tsx}', 'services/*/src/**/*.{jsx,tsx}'],
    ignores: testFiles,
    rules: errors(consumerRules),
  },
];
