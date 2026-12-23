import { tracerBande } from './bandes.ts';
import type { Surface } from './surface.ts';

/** Uranus roule couché : son anneau et ses bandes sont presque debout. */
export const BASCULE = 1.3 - Math.PI;

/** Presque nu : deux méridiens fins, et le cerceau fait le reste. */
export const uranus: Surface = {
  fond: 'opaline',
  ombre: { encre: 'ciel', opacite: 0.95 },
  imprimer(presse) {
    if (presse.finesse === 0) return;
    const forme = { creux: -0.12, vague: 0.004, angle: BASCULE };
    presse.aplat('bleu', 'ciel', (c) => {
      tracerBande(c, -0.84, -0.79, 3, forme);
      tracerBande(c, -0.68, -0.655, 5, forme);
    });
  },
};
