import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => mode === 'installer' ? {
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'release/offline' },
} : {});
