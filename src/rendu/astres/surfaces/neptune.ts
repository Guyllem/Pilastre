import { tracerBoucle, tracerRond, tracerRuban, type Point } from '../geometrie.ts';
import type { Surface } from './surface.ts';

/** Éclaircie en travers du disque : le visage y ressort mieux que sur le bleu nu. */
const ECLAIRCIE: readonly Point[] = [
  [-1.1, -0.1], [-0.6, -0.2], [0, -0.32], [0.6, -0.42], [1.1, -0.56],
  [1.1, 0.02], [0.6, 0.24], [0, 0.4], [-0.6, 0.38], [-1.1, 0.4],
];

/** Une tache sombre bordée d'un nuage clair, et de longues traînées peintes d'un seul geste. */
export const neptune: Surface = {
  fond: 'bleu',
  ombre: { encre: 'nuit', opacite: 0.5 },
  imprimer(presse) {
    presse.aplat('jaune', 'ciel', (c) => tracerBoucle(c, ECLAIRCIE), { opacite: 0.4 });
    presse.aplat('jaune', 'ciel', (c) => {
      tracerRuban(c, [[-0.98, -0.28], [-0.6, -0.46], [-0.24, -0.47], [0.1, -0.62]], 0.16);
      tracerRuban(c, [[-0.66, -0.78], [-0.34, -0.74], [0, -0.86]], 0.1);
      tracerRuban(c, [[0.16, -0.56], [0.44, -0.49], [0.86, -0.6]], 0.13);
      tracerRuban(c, [[-0.94, 0.4], [-0.4, 0.64], [0.2, 0.63], [0.7, 0.44]], 0.16);
      if (presse.finesse > 0) tracerRuban(c, [[-0.38, 0.84], [0, 0.87], [0.42, 0.78]], 0.08);
    });
    presse.aplat('trait', 'nuit', (c) => tracerRond(c, 0.46, -0.66, 0.29, 0.16, 4, 0.03), { opacite: 0.78 });
  },
};
