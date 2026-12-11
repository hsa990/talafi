import { defineConfig } from 'vitest/config';
import path from 'node:path';
const TEST_DB = 'postgresql://talafi:talafi_local_dev@127.0.0.1:54329/talafi_test?schema=public';
export default defineConfig({
  test: {
    fileParallelism: false,
    projects: [
      { extends: true, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node' } },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['tests/integration/global-setup.ts'],
          env: { DATABASE_URL: TEST_DB, INTELLIGENCE_URL: 'http://127.0.0.1:9' },
          testTimeout: 60_000,
          hookTimeout: 180_000,
          sequence: { concurrent: false },
        },
      },
    ],
  },
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
});
