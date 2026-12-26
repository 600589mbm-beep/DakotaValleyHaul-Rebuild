import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import { isLocalCity } from './src/data/cities.js';
import { isLocalCounty } from './src/data/counties.js';

export default defineConfig({
  site: 'https://dakotavalleyjunkremovalservice.com',
  output: 'static',
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [
    react(),
    // Omit lastmod until it can reflect each page's significant content changes.
    sitemap({
      filter: (url) => {
        const [section, slug, service] = new URL(url).pathname.split('/').filter(Boolean);
        // These old paths immediately forward to the city page on GitHub Pages.
        if (section === 'cities' && service === 'junk-pickup') return false;
        // Pages beyond the pickup area are noindex, so keep them out of the sitemap.
        if ((section === 'cities' || section === 'quote') && slug) return isLocalCity(slug);
        if (section === 'counties') return isLocalCounty(slug);
        return true;
      },
    }),
    icon(),
  ],
  build: {
    format: 'directory',
  },
  vite: {
    build: { assetsInlineLimit: 0 },
  },
});
