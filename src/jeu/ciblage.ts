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
 * Cible suivante quand on appuie sur une flèche : l'astre le plus proche dans le quart de plan qu'elle
 * désigne. Les quatre quarts couvrent tout : aucun astre d'une pile n'est hors de portée. Sans
 * candidat, la cible ne change pas.
 */
export function cibleVoisine(astres: readonly Place[], depuis: number | null, direction: Direction): number | null {
  const ici = astres.find((a) => a.id === depuis);
  if (!ici) return cibleInitiale(astres);
  const [ux, uy] = VECTEURS[direction];
  let meilleur = ici.id;
  let distance = Infinity;
  for (const a of astres) {
    const dx = a.x - ici.x;
    const dy = a.y - ici.y;
    const avance = dx * ux + dy * uy;
    const ecart = Math.abs(dx * uy) + Math.abs(dy * ux);
    if (a === ici || avance <= 0 || ecart > avance || Math.hypot(dx, dy) >= distance) continue;
    distance = Math.hypot(dx, dy);
    meilleur = a.id;
  }
  return meilleur;
}
