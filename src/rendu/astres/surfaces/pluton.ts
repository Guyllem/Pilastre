import { tracerBoucle, tracerRond, type Point } from '../geometrie.ts';
import type { Surface } from './surface.ts';

/** Terres sombres du sud, où le cœur plante sa pointe. */
const TERRES: readonly Point[] = [
  [-1.1, 0.12], [-0.86, 0.16], [-0.64, 0.34], [-0.36, 0.4], [0, 0.46], [0.36, 0.38], [0.66, 0.36], [0.88, 0.2],
  [1.1, 0.16], [1.1, 1.1], [-1.1, 1.1],
];

/** Son grand cœur clair, assez grand pour lui servir de visage. */
export const pluton: Surface = {
  fond: 'rose',
  ombre: { encre: 'brun', opacite: 0.55 },
  imprimer(presse) {
    presse.aplat('vermillon', 'vermillon', (c) => c.rect(-1, -1, 2, 2), { opacite: 0.22 });
    presse.aplat('bleu', 'brun', (c) => tracerBoucle(c, TERRES), { opacite: 0.85 });
    presse.aplat('jaune', 'papier', tracerCoeur, { lisere: 'rose' });
    if (presse.finesse < 2) return;
    presse.aplat(
      'trait',
      'brun',
      (c) => {
        tracerRond(c, -0.14, -0.8, 0.07, 0.055, 3);
        tracerRond(c, 0.12, -0.72, 0.045, 0.04, 5);
        tracerRond(c, -0.74, 0.42, 0.06, 0.07, 8);
      },
      { opacite: 0.75 },
    );
  },
};

function tracerCoeur(c: CanvasPath): void {
  c.moveTo(0.04, -0.3);
  c.bezierCurveTo(0.14, -0.6, 0.75, -0.6, 0.76, -0.08);
  c.bezierCurveTo(0.77, 0.26, 0.33, 0.52, 0.04, 0.8);
  c.bezierCurveTo(-0.26, 0.54, -0.68, 0.3, -0.67, -0.06);
  c.bezierCurveTo(-0.66, -0.56, -0.08, -0.6, 0.04, -0.3);
  c.closePath();
}
