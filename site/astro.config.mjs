// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://soundcarvers.com.br',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [react(), sitemap()],
  // Astro hashes its own inline scripts into a <meta> CSP; Caddy adds the rest of the policy as a header.
  security: { csp: true },
  vite: {
    plugins: [tailwindcss()],
    // Never inline fonts or images as data: URLs; the production CSP only allows font-src 'self'.
    build: { assetsInlineLimit: 0 },
  },
});
