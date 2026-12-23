/** Les trois objets du joueur. */
export type Objet = 'meteorite' | 'etoile' | 'onde';

/** Ordre d'affichage, et ordre dans lequel les paliers les rendent. */
export const OBJETS: readonly Objet[] = ['meteorite', 'etoile', 'onde'];

export const MAX_PAR_OBJET = 3;

export type Reserve = Record<Objet, number>;

/** Score à atteindre pour franchir le palier `i` (0 = le premier). L'écart grandit de 100 à chaque fois. */
export function palier(i: number): number {
  return 250 * (i + 1) + 50 * i * (i + 1);
}

/**
 * Objet que rendra le prochain palier : le premier non plein à partir de `tour`, dans l'ordre.
 * Rend `null` quand toutes les réserves sont pleines.
 */
export function objetARendre(reserve: Reserve, tour: number): Objet | null {
  for (let i = 0; i < OBJETS.length; i++) {
    const objet = OBJETS[(tour + i) % OBJETS.length]!;
    if (reserve[objet] < MAX_PAR_OBJET) return objet;
  }
  return null;
}
