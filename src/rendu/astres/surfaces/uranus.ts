import { tracerBande } from './bandes.ts';
import type { Surface } from './surface.ts';

/** Uranus roule couché : son anneau et ses bandes sont presque debout. */
export const BASCULE = 1.3 - Math.PI;

/** Presque nu : deux larges bandes pâles, et le cerceau fait le reste. */
export const uranus: Surface = {
  fond: 'opaline',
  ombre: { encre: 'ciel', opacite: 0.95 },
  imprimer(presse) {
    if (presse.finesse === 0) return;
    const forme = { creux: -0.12, vague: 0.004, angle: BASCULE };
    const bandes = (c: CanvasPath): void => {
      tracerBande(c, -1.1, -0.72, 3, forme);
      tracerBande(c, 0.5, 0.62, 5, forme);
    };
    presse.aplat('bleu', 'ciel', bandes, { opacite: 0.45 });
  },
};
