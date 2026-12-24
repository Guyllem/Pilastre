import { copyFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

const NOM_DU_JEU = 'Pilastre.html';

const LICENCES = {
  Pilastre: 'LICENSE',
  'Moteur physique Planck.js': 'node_modules/planck/LICENSE.txt',
  'Police Galindo': 'src/ui/polices/LICENCE-galindo.txt',
  'Police Kiwi Maru': 'src/ui/polices/LICENCE-kiwi-maru.txt',
};

/** Joint au fichier livré la licence du jeu et celles de ce qu'il embarque, comme elles le demandent. */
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

/** Elles mesurent du temps ou du son : elles passent seules, sinon la charge des autres tests les fausse. */
const MESURES = ['tests/navigateur/fluidite.test.ts', 'tests/navigateur/son.test.ts'];

const DELAIS_DU_NAVIGATEUR = { testTimeout: 60_000, hookTimeout: 30_000 };

const PARTIES_REELLES = { include: ['tests/navigateur/**/*.test.ts'], exclude: MESURES, ...DELAIS_DU_NAVIGATEUR };

/** Pour les machines de GitHub, qui ont peu de cœurs et pas de carte graphique. */
const PETITE_MACHINE = { provide: { sansCarteGraphique: true }, maxWorkers: 1, maxConcurrency: 2 };

declare module 'vitest' {
  interface ProvidedContext {
    sansCarteGraphique?: boolean;
  }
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
          ...PARTIES_REELLES,
          maxWorkers: 2,
          maxConcurrency: 4,
          sequence: { groupOrder: 1 },
        },
      },
      {
        test: {
          name: 'navigateur-leger',
          ...PARTIES_REELLES,
          ...PETITE_MACHINE,
          sequence: { groupOrder: 3 },
        },
      },
      {
        test: {
          name: 'navigateur-mesures',
          include: MESURES,
          ...DELAIS_DU_NAVIGATEUR,
          maxWorkers: 1,
          sequence: { groupOrder: 2 },
        },
      },
    ],
  },
});
