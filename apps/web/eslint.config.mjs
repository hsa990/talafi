import next from 'eslint-config-next';
const config = [
  { ignores: ['.next/**', '.next-build/**', 'node_modules/**', 'test-results/**', 'playwright-report/**', 'next-env.d.ts'] },
  ...next,
];
export default config;
