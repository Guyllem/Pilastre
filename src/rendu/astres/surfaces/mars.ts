import { tracerBoucle, tracerRond, tracerRuban, type Point } from '../geometrie.ts';
import type { Surface } from './surface.ts';

const CALOTTE: readonly Point[] = [
  [-0.5, -0.94],
  [-0.3, -0.82],
  [-0.14, -0.76],
  [0.0, -0.57],
  [0.17, -0.67],
  [0.32, -0.62],
  [0.47, -0.47],
  [0.62, -0.57],
  [0.86, -0.62],
  [0.5, -1.2],
  [-0.5, -1.2],
];

const BALAFRE: readonly Point[] = [
  [-0.14, -0.5],
  [-0.24, -0.22],
  [-0.33, 0.08],
  [-0.37, 0.36],
  [-0.33, 0.64],
];

/** Une calotte de glace qui coule comme un glaçage, et Valles Marineris en balafre sur l'œil. */
export const mars: Surface = {
  fond: 'vermillon',
  ombre: { encre: 'brun', opacite: 0.85 },
  imprimer(presse) {
    presse.aplat('bleu', 'brun', (c) => {
      tracerRuban(c, BALAFRE.map(([x, y]) => [x - 0.03, y - 0.012]), 0.1);
      if (presse.finesse === 0) return;
      tracerRond(c, 0.46, 0.68, 0.13, 0.1, 4);
      tracerRond(c, 0.72, 0.5, 0.06, 0.05, 6);
    });
    presse.aplat('trait', 'rose', (c) => {
      tracerRuban(c, BALAFRE, 0.075);
      if (presse.finesse === 0) return;
      tracerRuban(c, [[-0.45, 0.33], [-0.35, 0.3], [-0.23, 0.32]], 0.042, suture);
      tracerRuban(c, [[-0.45, 0.47], [-0.35, 0.45], [-0.23, 0.47]], 0.042, suture);
    });
    if (presse.finesse > 0) {
      presse.aplat('bleu', 'brun', (c) => tracerBoucle(c, CALOTTE.map(([x, y]) => [x + 0.02, y + 0.045])));
    }
    presse.aplat('trait', 'papier', (c) => tracerBoucle(c, CALOTTE));
  },
};

/** Point de suture : un trait droit, à peine arrondi aux bouts. */
function suture(avancee: number): number {
  return Math.min(1, 6 * avancee, 6 * (1 - avancee));
}
