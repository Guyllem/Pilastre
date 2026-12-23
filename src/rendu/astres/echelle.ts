import { densite } from '../densite.ts';

/** Taille d'un astre : en pixels de la page pour le style, en pixels d'écran pour la netteté. */
export interface Tailles {
  readonly page: number;
  readonly ecran: number;
}

/** Niveau de détail : 0 pour un astre minuscule, 1 pour un petit, 2 pour un grand. */
export type Finesse = 0 | 1 | 2;

/** Mesure un rayon tel qu'il apparaîtra, transformation du contexte et densité comprises. */
export function mesurer(ctx: CanvasRenderingContext2D, rayon: number): Tailles {
  const { a, b, c, d } = ctx.getTransform();
  const ecran = rayon * Math.sqrt(Math.abs(a * d - b * c));
  return { page: ecran / densite(), ecran };
}

/** Finesse adaptée à un rayon en pixels de la page. */
export function finessePour(page: number): Finesse {
  if (page < 17) return 0;
  return page < 34 ? 1 : 2;
}

/**
 * Épaisseur du trait encré, commune à tous, en fraction du rayon : jamais moins d'un pixel et demi,
 * sauf sur un astre si petit que le trait le couvrirait tout entier.
 */
export function epaisseurTrait(page: number): number {
  return Math.min(0.5, Math.max(1.5 / page, 0.045));
}
