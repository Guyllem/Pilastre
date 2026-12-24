import { HAUTEUR } from './constantes.ts';

interface Disque {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly rayon: number;
}

/**
 * Où s'arrêterait un astre de ce rayon lâché à la verticale de `x`, si rien ne bougeait.
 *
 * `touche` est l'identifiant du premier astre rencontré, ou `null` s'il atteint le fond.
 */
export function pointDeChute(
  astres: readonly Disque[],
  rayon: number,
  x: number,
): { y: number; touche: number | null } {
  let y = HAUTEUR - rayon;
  let touche: number | null = null;
  for (const astre of astres) {
    const somme = astre.rayon + rayon;
    const dx = astre.x - x;
    if (Math.abs(dx) >= somme) continue;
    const contact = astre.y - Math.sqrt(somme * somme - dx * dx);
    if (contact < y) {
      y = contact;
      touche = astre.id;
    }
  }
  return { y, touche };
}
