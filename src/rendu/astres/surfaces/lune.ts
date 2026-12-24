import { tracerBoucle, tracerRond } from '../geometrie.ts';
import type { Surface } from './surface.ts';

/** Une mer grise autour de l'œil, comme la tache d'un chien, et deux ou trois cratères. */
export const lune: Surface = {
  fond: 'papier',
  ombre: { encre: 'cendre', opacite: 0.9 },
  imprimer(presse) {
    presse.aplat('bleu', 'cendre', (c) => {
      tracerBoucle(c, [
        [0.12, -0.3],
        [0.34, -0.42],
        [0.6, -0.38],
        [0.72, -0.14],
        [0.62, 0.12],
        [0.42, 0.25],
        [0.2, 0.21],
        [0.08, 0.04],
        [0.13, -0.12],
      ]);
      tracerRond(c, -0.3, -0.66, 0.27, 0.16, 4, 0.08);
      tracerRond(c, 0.08, -0.74, 0.1, 0.08, 9);
    });
    if (presse.finesse === 0) return;
    presse.aplat('trait', 'cendre', (c) => {
      tracerRond(c, -0.72, 0.46, 0.15, 0.14, 4);
      tracerRond(c, -0.38, 0.72, 0.09, 0.08, 6);
      tracerRond(c, 0.52, -0.62, 0.08, 0.07, 3);
    });
    presse.aplat('trait', 'papier', (c) => {
      tracerRond(c, -0.695, 0.49, 0.105, 0.095, 4);
      tracerRond(c, -0.365, 0.735, 0.06, 0.05, 6);
    });
  },
};
