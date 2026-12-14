import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { cpSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildIslandVegetation } from './scripts/build-island-vegetation.mjs';

const vegetation = fileURLToPath(new URL('./public/models/duplicate-scene/', import.meta.url));
const branchVariants = fileURLToPath(new URL('./art/island-branches/', import.meta.url));

export default defineConfig({
  plugins: [react(), {
    name: 'island-shared-vegetation',
    apply: 'build',
    writeBundle(output) {
      if (!output.dir) return;
      const target = resolve(output.dir, 'models/island-vegetation-v1');
      buildIslandVegetation(vegetation, target);
      cpSync(branchVariants, target, { recursive: true });
    },
  }],
  base: './',
  server: { host: '0.0.0.0', port: 5173, strictPort: true },
  build: { target: 'es2022', sourcemap: true }
});