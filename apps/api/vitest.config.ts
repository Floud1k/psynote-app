import { fileURLToPath } from 'node:url';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

const pkg = (name: string) => fileURLToPath(new URL(`../../packages/${name}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    conditions: ['@psynote/source'],
    // Workspace packages always come from source in tests — also in globalSetup, which
    // ignores custom conditions — so tests never depend on a (possibly missing) dist/.
    alias: {
      '@psynote/contracts': pkg('contracts'),
      '@psynote/catalog': pkg('catalog'),
      '@psynote/legacy': pkg('legacy'),
    },
  },
  // Workspace packages are resolved from source, never from a possibly stale dist/.
  ssr: { resolve: { conditions: ['@psynote/source'], externalConditions: ['@psynote/source'] } },
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    server: { deps: { inline: [/@psynote\//] } },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts', 'src/**/*-cli.ts', 'src/infrastructure/db/schema/**'],
      thresholds: {
        lines: 70,
        branches: 60,
        'src/contexts/**/domain/**': { lines: 80, branches: 70 },
        'src/contexts/**/application/**': { lines: 80, branches: 60 },
      },
    },
    projects: [
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'], environment: 'node' } },
      {
        test: {
          name: 'integration',
          include: ['test/integration/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['test/support/global-setup.ts'],
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
    ],
  },
});
