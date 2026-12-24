import type { Visage } from '../contrat.ts';
import { ENCRES, type Encre } from '../../encres.ts';
import type { Finesse } from '../echelle.ts';
import { TOUR, type Point } from '../geometrie.ts';
import type { Caractere } from './caracteres.ts';

/** Proportions communes aux onze visages, en fractions du rayon. */
export const OEIL = { x: 0.315, y: 0.03, rx: 0.113, ry: 0.171 };
export const BOUCHE = { y: 0.26, demi: 0.155, hauteur: 0.265 };
export const JOUE = { x: 0.56, y: 0.265, rayon: 0.13 };

/** Glissement du visage sur la sphère quand le regard est à fond. */
export const GLISSEMENT = 0.08;

/** Ce que partagent tous les traits d'un visage en cours de dessin, dans son propre repère. */
export interface Trace {
  readonly ctx: CanvasRenderingContext2D;
  readonly visage: Visage;
  readonly caractere: Caractere;
  readonly finesse: Finesse;
  /** Rayon de l'astre en pixels d'écran. */
  readonly ecran: number;
  /** Horloge de l'astre, en secondes. */
  readonly temps: number;
  /** Écart entre les encres, de 0 à 1. */
  readonly registre: number;
  /** Épaisseur du trait, une fois l'agrandissement compensé. */
  readonly trait: number;
  /** Angle du visage à l'écran : les reflets des yeux restent tournés vers la lumière. */
  readonly angle: number;
  /** Glissement en cours. */
  readonly glisse: Point;
  /** Agrandissement des traits d'un petit astre, puis de leur écartement. */
  readonly loupe: number;
  readonly ecartement: number;
}

export function pastille(ctx: CanvasRenderingContext2D, x: number, y: number, rayon: number, encre: Encre): void {
  ctx.fillStyle = ENCRES[encre];
  ctx.beginPath();
  ctx.arc(x, y, rayon, 0, TOUR);
  ctx.fill();
}
