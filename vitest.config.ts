import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@vn-lite/shared': resolve(__dirname, 'packages/shared/src/index.ts'),
      '@vn-lite/script': resolve(__dirname, 'packages/script/src/index.ts'),
      '@vn-lite/runtime': resolve(__dirname, 'packages/runtime/src/index.ts'),
    },
  },
  test: {
    include: ['packages/**/src/**/*.test.ts', 'apps/**/src/**/*.test.ts'],
    environment: 'node',
  },
});
