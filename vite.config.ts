import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

const NOM_DU_JEU = 'Pilastre.html';

/** Copie le fichier assemblé à la racine du projet, là où on double-clique dessus. */
function livrerALaRacine(): Plugin {
  return {
    name: 'pilastre:livrer-a-la-racine',
    apply: 'build',
    closeBundle() {
      copyFileSync(resolve('dist', NOM_DU_JEU), resolve(NOM_DU_JEU));
    },
  };
}

export default defineConfig({
  plugins: [viteSingleFile({ outputFileName: NOM_DU_JEU }), livrerALaRacine()],
  build: { target: 'es2022', emptyOutDir: true },
  test: {
    projects: [
      { test: { name: 'unitaires', include: ['tests/unitaires/**/*.test.ts'] } },
      {
        test: {
          name: 'navigateur',
          include: ['tests/navigateur/**/*.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 30_000,
          maxWorkers: 4,
        },
      },
    ],
  },
});
