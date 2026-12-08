/**
 * DDD layering for apps/api:
 *  - domain: pure (no Nest, Drizzle, pg; only the shared kernel and its own context)
 *  - application: domain + ports, no infrastructure
 *  - contexts talk to each other through application facades / ports, never another context's
 *    infrastructure or interface. Exceptions: the portability context (anti-corruption layer for
 *    legacy imports) and infrastructure adapters implementing ports with another context's facade.
 */
const CTX = '^apps/api/src/contexts/([^/]+)/';

module.exports = {
  forbidden: [
    {
      name: 'domain-is-pure',
      severity: 'error',
      from: { path: '^apps/api/src/(contexts/[^/]+|shared-kernel)/domain/' },
      to: { path: ['node_modules/(@nestjs|drizzle-orm|pg|express|jose|@node-rs)/', '^apps/api/src/infrastructure/', '/(application|infrastructure|interface)/'] },
    },
    {
      name: 'application-has-no-infrastructure',
      severity: 'error',
      from: { path: CTX + 'application/' },
      to: { path: ['^apps/api/src/infrastructure/', '/infrastructure/', '/interface/', 'node_modules/(drizzle-orm|pg)/'] },
    },
    {
      name: 'no-cross-context-infrastructure-or-interface',
      severity: 'error',
      from: { path: CTX, pathNot: '^apps/api/src/contexts/(portability|system)/' },
      to: { path: '^apps/api/src/contexts/([^/]+)/(infrastructure|interface)/', pathNot: '^apps/api/src/contexts/$1/' },
    },
    {
      name: 'no-cross-context-domain-from-domain',
      severity: 'error',
      from: { path: CTX + 'domain/' },
      to: { path: '^apps/api/src/contexts/([^/]+)/domain/', pathNot: '^apps/api/src/contexts/$1/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: { path: '^apps/api/src/' },
      to: { circular: true, pathNot: '\\.module\\.ts$' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'apps/api/tsconfig.json' },
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['@psynote/source', 'import', 'default'] },
  },
};
