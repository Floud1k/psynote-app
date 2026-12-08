import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { conditions: ['@psynote/source'] },
  test: { include: ['test/**/*.test.ts'], coverage: { include: ['src/**'] } },
});
