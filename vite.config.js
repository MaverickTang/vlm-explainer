import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative base path allows deploying dist/ cleanly on any GitHub Pages subpath
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/katex/')) {
            return 'vendor-katex';
          }
          if (id.includes('/node_modules/')) {
            return 'vendor';
          }
          if (id.includes('/src/data/trained/')) {
            return 'trained-data';
          }
          if (id.includes('/src/components/stages/ch1/') || id.endsWith('/VitStage.jsx')) {
            return 'stage-ch1';
          }
          if (id.includes('/src/components/stages/ch2/') || id.endsWith('/ClipSiglipStage.jsx')) {
            return 'stage-ch2';
          }
          if (id.includes('/src/components/stages/ch3/') || id.endsWith('/VlmArchStage.jsx')) {
            return 'stage-ch3';
          }
          if (id.includes('/src/components/stages/ch4/') || id.endsWith('/LatentDiffusionStage.jsx')) {
            return 'stage-ch4';
          }
          if (id.includes('/src/components/stages/ch5/') || id.endsWith('/DitFlowStage.jsx')) {
            return 'stage-ch5';
          }
          if (id.includes('/src/components/stages/ch6/') || id.endsWith('/UnifiedStage.jsx')) {
            return 'stage-ch6';
          }
          return undefined;
        },
      },
    },
  },
});
