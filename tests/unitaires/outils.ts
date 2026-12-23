import type { Evenement } from '../../src/jeu/evenements.ts';
import type { Niveau } from '../../src/jeu/niveaux.ts';
import { Partie } from '../../src/jeu/partie.ts';
import type { AstreSauve, SauvegardePartie } from '../../src/jeu/sauvegarde.ts';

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
    astres: astres.map(([niveau, x, y, plus], i) => ({
      id: i + 1,
      niveau,
      x,
      y,
      angle: 0,
      vx: 0,
      vy: 0,
      va: 0,
      age: 10,
      grace: 0,
      dehors: 0,
      chaine: 0,
      dort: false,
      ...plus,
    })),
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
