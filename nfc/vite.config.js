import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  build: {
    target: ['safari15', 'chrome89'],
    outDir: 'www',
    emptyOutDir: true
  }
});
