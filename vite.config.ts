import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          katex: ['katex'],
          highlight: ['highlight.js'],
          jszip: ['jszip'],
          markdown: ['marked', 'dompurify'],
        },
      },
    },
  },
});
