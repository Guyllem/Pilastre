import { TOUR, melanger, tracerBoucle, tracerRuban, type Point } from '../geometrie.ts';
import type { Surface } from './surface.ts';

/** Nuages en volutes, coiffés comme une star des années quarante. */
export const venus: Surface = {
  fond: 'paille',
  ombre: { encre: 'orange', opacite: 0.85 },
  imprimer(presse) {
    presse.aplat('jaune', 'jaune', (c) => {
      tracerRuban(c, [[-1.05, 0.28], [-0.74, 0.5], [-0.42, 0.62], [-0.1, 0.62]], 0.13);
    });
    presse.aplat('vermillon', 'orange', (c) =>
      tracerBoucle(c, [
        [-1.12, -0.02],
        [-0.88, -0.3],
        [-0.64, -0.56],
        [-0.3, -0.71],
        [0, -0.76],
        [0.2, -0.81],
        [0.36, -0.86],
        [0.4, -1.2],
        [-0.8, -1.2],
      ]),
    );
    presse.aplat('vermillon', 'orange', (c) => {
      tracerRuban(c, [[-0.1, -0.86], [0.18, -0.88], ...volute(0.42, -0.6, 0.26, -1.6, 1.3)], 0.17, meche);
      const bas: Point[] = [[1.04, 0.44], [0.8, 0.7], [0.44, 0.86], [0.1, 0.9]];
      tracerRuban(c, [...bas, ...volute(-0.14, 0.72, 0.18, 1.6, 1.2)], 0.13, meche);
    });
    if (presse.finesse === 0) return;
    presse.aplat('jaune', 'jaune', (c) => {
      tracerRuban(c, [[-0.94, -0.3], [-0.66, -0.66], [-0.24, -0.84], [0.14, -0.86]], 0.05);
      tracerRuban(c, [[-0.7, -0.74], [-0.36, -0.9], [0, -0.95]], 0.04);
    });
  },
};

/** Spirale qui s'enroule vers son centre, dans le sens des aiguilles d'une montre. */
function volute(x: number, y: number, rayon: number, depart: number, tours: number): Point[] {
  const pas = 16;
  return Array.from({ length: pas }, (_, i): Point => {
    const part = i / (pas - 1);
    const angle = depart + part * tours * TOUR;
    const distance = melanger(rayon, rayon * 0.24, part ** 0.85);
    return [x + Math.cos(angle) * distance, y + Math.sin(angle) * distance];
  });
}

/** Épaisse à la racine, elle s'affine jusqu'à la pointe de la boucle. */
function meche(avancee: number): number {
  return Math.min(1, 0.6 + avancee * 1.6) * (1 - avancee * 0.62) * Math.min(1, (1 - avancee) * 6);
}
