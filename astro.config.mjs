// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import preloadImports from './integrations/preload-imports.mjs';

// https://astro.build/config
export default defineConfig({
  site: 'https://dilukshan.dev',
  trailingSlash: 'always',
  integrations: [sitemap(), preloadImports()],
  // A page change should take one trip to the server and no more: with a separate stylesheet
  // it takes a second one, in the dark. And on a slow line the router waits for its own prefetch
  // and then asks again, while on a fast one the fade covers all of it anyway.
  build: { inlineStylesheets: 'always' },
  prefetch: false,
  redirects: {
    // NoxHD is now the 3D studio; the old UI library page is gone.
    '/projects/noxhd-ui/': '/projects/noxhd/',
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Figtree',
      cssVariable: '--font-figtree',
      weights: ['300 900'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Arial', 'sans-serif'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Geist Mono',
      cssVariable: '--font-geist-mono',
      weights: ['100 900'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Consolas', 'monospace'],
    },
  ],
});
