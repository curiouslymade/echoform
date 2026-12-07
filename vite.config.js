import { defineConfig } from 'vite';
import sitePlugin from './scripts/vite-plugin-site.mjs';

export default defineConfig({
  plugins: [sitePlugin()],
  build: {
    // No data: URIs, so the Content Security Policy can stay at 'self'.
    assetsInlineLimit: 0,
    target: 'es2022',
  },
});
