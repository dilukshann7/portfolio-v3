// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://dilukshan.dev',
  trailingSlash: 'always',
  integrations: [sitemap()],
  redirects: {
    // NoxHD is now the 3D studio; the old UI library page is gone.
    '/projects/noxhd-ui/': '/projects/noxhd/',
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: 'Special Gothic',
      cssVariable: '--font-special-gothic',
      weights: ['400 700'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Arial', 'sans-serif'],
    },
    {
      provider: fontProviders.fontsource(),
      name: 'Spline Sans Mono',
      cssVariable: '--font-spline-mono',
      weights: ['300 700'],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['Consolas', 'monospace'],
    },
  ],
});
