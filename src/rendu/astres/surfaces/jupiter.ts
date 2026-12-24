import { TOUR, tracerRond, tracerRuban, type Point } from '../geometrie.ts';
import { tracerBande } from './bandes.ts';
import type { Surface } from './surface.ts';

/** L'œil de la tempête, d'un seul coup de pinceau. */
const SPIRALE = Array.from({ length: 12 }, (_, i): Point => {
  const angle = 2.8 + (i / 11) * 0.78 * TOUR;
  const rayon = 1 - 0.45 * (i / 11);
  return [-0.45 + Math.cos(angle) * 0.15 * rayon, 0.6 + Math.sin(angle) * 0.085 * rayon];
});

/** De larges bandes et la grande tache rouge, posée comme une pastille. */
export const jupiter: Surface = {
  fond: 'papier',
  ombre: { encre: 'brun', opacite: 0.55 },
  imprimer(presse) {
    presse.aplat('vermillon', 'orange', (c) => {
      tracerBande(c, -1.2, -0.82, 2, { vague: 0.02 });
      tracerBande(c, -0.7, -0.36, 4, { vague: 0.03 });
      tracerBande(c, 0.4, 0.66, 9, { vague: 0.025 });
    });
    presse.aplat('bleu', 'brun', (c) => {
      tracerBande(c, -0.62, -0.47, 14, { vague: 0.024 });
      tracerBande(c, 0.78, 1.3, 6, { vague: 0.02 });
    });
    if (presse.finesse === 2) {
      const trainees = (c: CanvasPath): void => {
        tracerRuban(c, [[0.08, 0.56], [0.4, 0.55], [0.8, 0.5]], 0.045);
        tracerRuban(c, [[-0.86, -0.36], [-0.5, -0.32], [-0.2, -0.32]], 0.03);
      };
      presse.aplat('bleu', 'brun', trainees, { opacite: 0.8 });
    }
    presse.aplat('trait', 'papier', (c) => tracerRond(c, -0.46, 0.6, 0.32, 0.21, 5, 0.02));
    presse.aplat('vermillon', 'vermillon', (c) => tracerRond(c, -0.46, 0.6, 0.255, 0.155, 5, 0.02));
    if (presse.finesse === 2) presse.aplat('trait', 'brun', (c) => tracerRuban(c, SPIRALE, 0.032));
  },
};
