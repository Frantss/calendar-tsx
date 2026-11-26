import { defineConfig } from 'cf/config';

export default defineConfig(({ mode, isPreview }) => ({
  accountId: '3840e9fab371f44281c4d0cd5d247f26',
  worker: {
    name: 'calendar-tsx-docs',
    entrypoint: '@tanstack/react-start/server-entry',
    compatibilityDate: '2026-11-06',
    compatibilityFlags: ['nodejs_compat'],
    domains: mode === 'production' && !isPreview ? ['calendar-tsx.frantss.uy'] : [],
    workersDev: mode !== 'production' || isPreview,
    assets: {
      notFoundHandling: 'none',
      // Docs negotiate Markdown through request middleware, even when HTML was prerendered.
      runWorkerFirst: ['/docs', '/docs/*', '/api/*', '/og/*', '/llms.txt', '/llms-full.txt', '/sitemap.xml'],
    },
    observability: { enabled: true, traces: { enabled: true } },
  },
}));
