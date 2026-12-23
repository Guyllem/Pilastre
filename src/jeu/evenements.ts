import type { Niveau } from './niveaux.ts';
import type { Objet } from './objets.ts';

/** Ce qui vient de se passer dans la partie, pour que le rendu et le son y réagissent. */
export type Evenement =
  | { type: 'lacher'; id: number; niveau: Niveau; x: number }
  /** Le satellite tient un nouvel astre. */
  | { type: 'pret'; niveau: Niveau }
  /** Choc contre le décor (`autre` vaut `null`) ou un voisin ; `force` va de 0 à 1. */
  | { type: 'impact'; id: number; autre: number | null; niveau: Niveau; force: number; x: number; y: number }
  /** `niveau` et `id` sont ceux de l'astre créé ; `chaine` compte les fusions enchaînées. */
  | {
      type: 'fusion';
      id: number;
      parents: readonly [number, number];
      niveau: Niveau;
      x: number;
      y: number;
      points: number;
      chaine: number;
    }
  /** Deux Soleils se sont réunis et s'effondrent ; la déflagration suit `DELAI_DEFLAGRATION` plus tard. */
  | { type: 'supernova'; parents: readonly [number, number]; x: number; y: number; points: number }
  | { type: 'deflagration'; x: number; y: number }
  | { type: 'meteorite'; id: number; niveau: Niveau; x: number; y: number }
  /** L'étoile filante a remplacé l'astre `ancien` par l'astre `id`, un niveau au-dessus. */
  | { type: 'evolution'; ancien: number; id: number; niveau: Niveau; x: number; y: number }
  | { type: 'onde' }
  | { type: 'objetGagne'; objet: Objet }
  | { type: 'fin'; id: number; x: number; y: number };
