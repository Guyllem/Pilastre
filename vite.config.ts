import { copyFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

const NOM_DU_JEU = 'Pilastre.html';

const LICENCES = {
  'Moteur physique Planck.js': 'node_modules/planck/LICENSE.txt',
  'Police Galindo': 'src/ui/polices/LICENCE-galindo.txt',
  'Police Kiwi Maru': 'src/ui/polices/LICENCE-kiwi-maru.txt',
};

/** Joint au fichier livré les licences de ce qu'il embarque, comme elles le demandent. */
function joindreLesLicences(): Plugin {
  return {
    name: 'pilastre:joindre-les-licences',
    apply: 'build',
    transformIndexHtml(html) {
      const textes = Object.entries(LICENCES).map(([quoi, fichier]) => `${quoi}\n\n${readFileSync(resolve(fichier), 'utf8').trim()}`);
      return `${html.trimEnd()}\n<!--\n${textes.join('\n\n')}\n-->\n`;
    },
  };
}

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
  plugins: [joindreLesLicences(), viteSingleFile({ outputFileName: NOM_DU_JEU }), livrerALaRacine()],
  build: { target: 'es2022', emptyOutDir: true },
  test: {
    projects: [
      {
        test: {
          name: 'unitaires',
          include: ['tests/unitaires/**/*.test.ts'],
          testTimeout: 30_000,
        },
      },
      {
        test: {
          name: 'navigateur',
          include: ['tests/navigateur/**/*.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 30_000,
          maxWorkers: 4,
          sequence: { groupOrder: 1 },
        },
      },
    ],
  },
});
