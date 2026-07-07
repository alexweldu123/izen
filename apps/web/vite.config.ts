import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  ssr: {
    // Bundle these into the SSR build instead of leaving them as runtime
    // `import`s. `react-helmet-async` is CJS and breaks Node's ESM named-export
    // lookup when externalized.
    noExternal: ['@izone/shared', 'react-helmet-async'],
  },
  build: {
    sourcemap: true,
    // Emit `.vite/manifest.json` alongside the build so the SSR middleware
    // can resolve the hashed entry-client URL to pass via `bootstrapModules`.
    // Without this, React's `pipe(res)` closes the response before our
    // template `tail` (which holds the `<script>` tag) can be written.
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
});
