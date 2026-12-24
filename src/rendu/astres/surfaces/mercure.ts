import { TOUR, tracerDecoupe, tracerRond, type Point } from '../geometrie.ts';
import type { Surface } from './surface.ts';

interface Eclat {
  readonly centre: Point;
  /** Distance des creux entre deux rayons. */
  readonly creux: number;
  /** Rayons d'éjecta : direction en degrés et longueur. */
  readonly rayons: readonly Point[];
}

const ECLAT: Eclat = {
  centre: [0.4, -0.54],
  creux: 0.2,
  rayons: [
    [6, 0.52],
    [40, 0.5],
    [68, 0.86],
    [103, 0.36],
    [138, 0.7],
    [167, 1.16],
    [198, 0.62],
    [232, 0.6],
    [272, 0.44],
    [322, 0.46],
  ],
};

/** De très loin, l'étoile se pose au milieu du front et ne garde que quatre branches. */
const ECLAT_MINUSCULE: Eclat = {
  centre: [0.02, -0.56],
  creux: 0.17,
  rayons: [
    [0, 0.6],
    [90, 0.46],
    [180, 0.6],
    [270, 0.5],
  ],
};

/** Un cratère tout neuf qui éclate en étoile, façon « bing ». */
export const mercure: Surface = {
  fond: 'cendre',
  ombre: { encre: 'nuitClaire', opacite: 0.85 },
  imprimer(presse) {
    if (presse.finesse === 0) {
      presse.aplat('trait', 'papier', (c) => tracerEclat(c, ECLAT_MINUSCULE));
      return;
    }
    presse.aplat(
      'bleu',
      'nuitClaire',
      (c) => {
        tracerRond(c, -0.66, 0.5, 0.14, 0.12, 2);
        tracerRond(c, -0.34, 0.76, 0.09, 0.07, 5);
        tracerRond(c, -0.82, 0.18, 0.06, 0.07, 9);
        tracerRond(c, 0.3, 0.7, 0.11, 0.09, 12);
      },
      { opacite: 0.55 },
    );
    presse.aplat('trait', 'papier', (c) => tracerEclat(c, ECLAT));
    presse.aplat('trait', 'nuitClaire', (c) => tracerRond(c, ...ECLAT.centre, 0.1, 0.09, 3));
  },
};

function tracerEclat(c: CanvasPath, { centre, creux, rayons }: Eclat): void {
  const autour = (degres: number, distance: number): Point => {
    const angle = (degres / 360) * TOUR;
    return [centre[0] + Math.cos(angle) * distance, centre[1] + Math.sin(angle) * distance];
  };
  const pointes = rayons.flatMap(([degres, longueur], i): Point[] => {
    const [suivant] = rayons[(i + 1) % rayons.length]!;
    return [autour(degres, longueur), autour(degres + ((suivant - degres + 360) % 360) / 2, creux)];
  });
  tracerDecoupe(c, pointes, 0.012);
}
