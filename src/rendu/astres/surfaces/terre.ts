import { tracerDecoupe, type Point } from '../geometrie.ts';
import { globe } from './globe.ts';
import type { Surface } from './surface.ts';

const AFRIQUE: readonly Point[] = [
  [-6, 36], [10, 37], [12, 33], [20, 31], [32, 31], [37, 21], [43, 12], [51, 12], [47, 3], [40, -5],
  [40, -15], [35, -24], [31, -30], [19, -35], [13, -20], [12, -8], [9, 1], [8, 5], [-7, 5], [-13, 9],
  [-17, 15], [-16, 23], [-10, 31],
];

const EUROPE: readonly Point[] = [
  [-9, 37], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54], [9, 57], [12, 54], [21, 55], [28, 60],
  [40, 66], [70, 70], [90, 50], [75, 20], [58, 24], [52, 16], [44, 13], [35, 29], [36, 37], [27, 37],
  [23, 37], [20, 41], [13, 45], [18, 40], [16, 38], [10, 44], [3, 42], [-2, 37],
];

const SCANDINAVIE: readonly Point[] = [
  [6, 58], [5, 62], [14, 68], [26, 71], [30, 66], [24, 65], [18, 61], [17, 57], [12, 56], [11, 59],
];

const BRETAGNE: readonly Point[] = [[-5, 50], [1, 51], [0, 54], [-3, 58], [-6, 57], [-4, 54]];

const AMERIQUE_SUD: readonly Point[] = [
  [-78, 8], [-72, 12], [-60, 9], [-50, 1], [-35, -6], [-39, -16], [-48, -27], [-57, -36], [-65, -43],
  [-69, -54], [-75, -48], [-71, -20], [-81, -5],
];

const AMERIQUE_NORD: readonly Point[] = [
  [-81, 25], [-81, 31], [-75, 36], [-70, 42], [-60, 46], [-56, 52], [-64, 60], [-78, 62], [-95, 60],
  [-120, 50], [-110, 24], [-97, 20], [-97, 28], [-88, 30],
];

const GROENLAND: readonly Point[] = [[-44, 60], [-22, 70], [-20, 80], [-60, 80], [-54, 68]];

/** L'Afrique et l'Europe d'un côté, les Amériques de l'autre : le visage nage dans l'Atlantique. */
export const terre: Surface = {
  fond: 'ciel',
  ombre: { encre: 'bleu', opacite: 0.85 },
  imprimer(presse) {
    const place = globe(-8, 14);
    presse.aplat(
      'jaune',
      'vert',
      (c) => {
        for (const terres of [AFRIQUE, EUROPE, SCANDINAVIE, BRETAGNE, AMERIQUE_SUD, AMERIQUE_NORD, GROENLAND]) {
          tracerDecoupe(c, terres.map(place), 0.02);
        }
      },
      { lisere: 'jaune' },
    );
    presse.aplat('trait', 'papier', (c) => {
      tracerNuage(c, -0.1, -0.42, 0.52);
      tracerNuage(c, 0.5, -0.66, 0.4);
    });
  },
};

/** Nuage d'imprimeur : trois bandes arrondies empilées de travers. */
function tracerNuage(c: CanvasPath, x: number, y: number, taille: number): void {
  const epaisseur = 0.17 * taille;
  for (const [dx, dy, part] of [[0, 0, 1], [-0.26, -0.15, 0.6], [0.32, 0.15, 0.64]] as const) {
    const longueur = 0.74 * part * taille;
    c.roundRect(x + dx * taille - longueur / 2, y + dy * taille - epaisseur / 2, longueur, epaisseur, epaisseur / 2);
  }
}
