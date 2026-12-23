import { tracerBande } from './bandes.ts';
import type { Surface } from './surface.ts';

/** Ocre rayé, sobre : c'est l'anneau qui parle. */
export const saturne: Surface = {
  fond: 'jaune',
  ombre: { encre: 'brun', opacite: 0.6 },
  imprimer(presse) {
    presse.aplat('vermillon', 'orange', (c) => {
      tracerBande(c, -1, -0.66, 3);
      tracerBande(c, -0.46, -0.34, 7);
      tracerBande(c, 0.5, 1.2, 11);
    });
    presse.aplat('jaune', 'paille', (c) => tracerBande(c, -0.6, -0.5, 5));
  },
};
