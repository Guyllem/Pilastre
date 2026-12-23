import { tracerRond } from '../geometrie.ts';
import { tracerBande } from './bandes.ts';
import type { Surface } from './surface.ts';

/** De larges bandes et la grande tache rouge, posée comme une pastille. */
export const jupiter: Surface = {
  fond: 'papier',
  ombre: { encre: 'brun', opacite: 0.55 },
  imprimer(presse) {
    presse.aplat('vermillon', 'orange', (c) => {
      tracerBande(c, -1.2, -0.78, 2, { vague: 0.02 });
      tracerBande(c, 0.4, 0.66, 9, { vague: 0.025 });
    });
    presse.aplat('bleu', 'brun', (c) => {
      tracerBande(c, -0.68, -0.42, 4, { vague: 0.025 });
      tracerBande(c, 0.78, 1.3, 6, { vague: 0.02 });
    });
    presse.aplat('trait', 'papier', (c) => tracerRond(c, -0.46, 0.6, 0.32, 0.21, 5, 0.02));
    presse.aplat('vermillon', 'vermillon', (c) => tracerRond(c, -0.46, 0.6, 0.255, 0.155, 5, 0.02));
  },
};
