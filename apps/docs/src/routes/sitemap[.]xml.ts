import { createFileRoute } from '@tanstack/react-router';
import { source } from '@/lib/source';

const SITE_ORIGIN = 'https://calendar-tsx.frantss.uy';

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function createSitemap() {
  const paths = ['/', '/docs/playground', ...source.getPages().map(page => page.url)];
  const urls = paths.map(path => `  <url><loc>${escapeXml(new URL(path, SITE_ORIGIN).href)}</loc></url>`);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () =>
        new Response(createSitemap(), {
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
          },
        }),
    },
  },
});
