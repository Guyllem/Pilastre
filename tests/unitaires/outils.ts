import type { Evenement } from '../../src/jeu/evenements.ts';
import type { Niveau } from '../../src/jeu/niveaux.ts';
import type { Palmares } from '../../src/jeu/palmares.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { ASTRE_NEUF, type AstreSauve, type SauvegardePartie } from '../../src/jeu/sauvegarde.ts';

/** Le palmarès d'avant la première partie. */
export const PALMARES_VIDE: Palmares = {
  meilleures: [],
  stats: {
    parties: 0,
    points: 0,
    fusions: 0,
    lachers: 0,
    supernovas: 0,
    objetsUtilises: 0,
    duree: 0,
    plusGrand: null,
  },
};

export type AstreDonne = readonly [niveau: Niveau, x: number, y: number, plus?: Partial<AstreSauve>];

export interface Situation extends Partial<Omit<SauvegardePartie, 'astres'>> {
  astres?: readonly AstreDonne[];
}

/** Partie placée dans une situation donnée, en passant par le vrai format de sauvegarde. */
export function partieAvec({ astres = [], ...reste }: Situation = {}): Partie {
  const base = Partie.nouvelle(1).exporter();
  return Partie.reprendre({
    ...base,
    prochainId: astres.length + 1,
    astres: astres.map(([niveau, x, y, plus], i) => ({ ...ASTRE_NEUF, id: i + 1, niveau, x, y, age: 10, ...plus })),
    ...reste,
  });
}

/** Fait avancer la partie par petites tranches et rend tous les événements produits. */
export function avancerDe(partie: Partie, secondes: number, tranche = 1 / 60): Evenement[] {
  const evenements: Evenement[] = [];
  for (let t = 0; t < secondes - 1e-9; t += tranche) {
    partie.avancer(Math.min(tranche, secondes - t));
    evenements.push(...partie.prendreEvenements());
  }
  return evenements;
}

/** Pile d'astres tous différents, déjà posée, dont le sommet dépasse nettement la limite. */
export function pileTropHaute(): Situation {
  const partie = partieAvec({
    astres: (
      [
        [11, 2.95, 9],
        [10, 7.5, 5],
        [9, 2.1, 2.5],
        [8, 7.5, -0.5],
        [7, 4.6, -3],
        [6, 5, -6],
        [5, 3, -8.5],
      ] as const
    ).map(([niveau, x, y]) => [niveau, x, y, { grace: 1e6 }] as const),
  });
  avancerDe(partie, 5);
  const { astres, ...reste } = partie.exporter();
  return { ...reste, astres: astres.map((a) => [a.niveau, a.x, a.y, { ...a, grace: 0, dehors: 0 }] as const) };
}

export function deType<T extends Evenement['type']>(
  evenements: readonly Evenement[],
  type: T,
): Extract<Evenement, { type: T }>[] {
  return evenements.filter((e): e is Extract<Evenement, { type: T }> => e.type === type);
}
