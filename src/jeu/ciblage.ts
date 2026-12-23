interface Place {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

export type Direction = 'gauche' | 'droite' | 'haut' | 'bas';

const VECTEURS: Record<Direction, readonly [x: number, y: number]> = {
  gauche: [-1, 0],
  droite: [1, 0],
  haut: [0, -1],
  bas: [0, 1],
};

/** Première cible proposée au clavier : l'astre le plus haut de la pile. */
export function cibleInitiale(astres: readonly Place[]): number | null {
  return astres.reduce<Place | null>((haut, a) => (!haut || a.y < haut.y ? a : haut), null)?.id ?? null;
}

/**
 * Cible suivante quand on appuie sur une flèche : l'astre le plus proche dans cette direction, en
 * préférant ceux qui sont bien dans l'axe. Sans candidat, la cible ne change pas.
 */
export function cibleVoisine(astres: readonly Place[], depuis: number | null, direction: Direction): number | null {
  const ici = astres.find((a) => a.id === depuis);
  if (!ici) return cibleInitiale(astres);
  const [ux, uy] = VECTEURS[direction];
  let meilleur = ici.id;
  let meilleureNote = Infinity;
  for (const a of astres) {
    const dx = a.x - ici.x;
    const dy = a.y - ici.y;
    const avance = dx * ux + dy * uy;
    const ecart = Math.abs(dx * uy) + Math.abs(dy * ux);
    if (a === ici || avance <= 0.05 || ecart > avance * 2.4) continue;
    const note = avance + ecart * 1.6;
    if (note < meilleureNote) {
      meilleureNote = note;
      meilleur = a.id;
    }
  }
  return meilleur;
}
