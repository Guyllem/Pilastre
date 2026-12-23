import type { Encre } from '../../encres.ts';
import type { Ombre } from '../lumiere.ts';
import type { Presse } from '../presse.ts';

/** Tout ce qui est imprimé sur un astre et tourne avec lui, visage excepté. */
export interface Surface {
  /** Encre pleine qui couvre tout le disque. */
  readonly fond: Encre;
  readonly ombre: Ombre;
  /** Détails, du plus profond au plus proche ; le débord hors du disque est rogné par l'appelant. */
  imprimer(presse: Presse): void;
}
