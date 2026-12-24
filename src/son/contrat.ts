import { DELAI_DEFLAGRATION } from '../jeu/constantes.ts';
import type { Niveau } from '../jeu/niveaux.ts';

/**
 * Élan des effets qui s'annoncent : secondes entre l'appel et le temps fort. Pour que choc et image
 * tombent ensemble, on les demande d'autant plus tôt.
 */
export const ELANS = { meteorite: 0.12, etoile: 0.39, supernova: DELAI_DEFLAGRATION } as const;

/** Tout ce que le jeu peut faire entendre, en dehors de la musique. */
export type EffetSonore =
  /** Un astre quitte le satellite. */
  | { type: 'lacher'; niveau: Niveau }
  /** Un astre touche le fond, une paroi ou un voisin ; `force` va de 0 à 1. */
  | { type: 'impact'; niveau: Niveau; force: number }
  /** Deux astres deviennent un astre de `niveau` ; `chaine` compte les fusions enchaînées (1, 2…). */
  | { type: 'fusion'; niveau: Niveau; chaine: number }
  | { type: 'supernova' }
  /** La météorite arrive sur sa cible. */
  | { type: 'meteorite' }
  /** L'étoile filante arrive sur sa cible, qui devient un astre de `niveau`. */
  | { type: 'etoile'; niveau: Niveau }
  /** Début de l'onde gravitationnelle (elle dure environ 1,6 s). */
  | { type: 'onde' }
  /** Un palier de score rend un objet. */
  | { type: 'objetGagne' }
  /** On entre en mode visée (`choisir`), ou on en sort sans rien utiliser (`annuler`). */
  | { type: 'choisir' }
  | { type: 'annuler' }
  /** Action impossible : objet épuisé, cible interdite. */
  | { type: 'refus' }
  /** Le record vient d'être battu, en cours de partie. */
  | { type: 'record' }
  /** La partie est perdue : les astres s'endorment. */
  | { type: 'fin' }
  /** Clic sur un bouton de l'interface. */
  | { type: 'bouton' };

export interface MoteurSon {
  /** À appeler dans un geste de l'utilisateur : crée ou relance le contexte audio, sauf s'il est figé. */
  reveiller(): void;
  /** Coupe tout le son (onglet caché), puis le relance. */
  suspendre(): void;
  reprendre(): void;
  /** Fige le son avec l'image, le temps d'une pause : ni un geste ni le retour de la fenêtre ne le réveillent. */
  figer(): void;
  /** Rend un son figé. Sans `suite`, ce qui sonnait est oublié : le joueur part ailleurs. */
  degeler(suite: boolean): void;
  /** Volumes de 0 à 1, appliqués sans clic. */
  reglerMusique(volume: number): void;
  reglerEffets(volume: number): void;
  jouer(effet: EffetSonore): void;
  /** Tension de la partie, de 0 (calme) à 1 (défaite imminente) : pouls grave et musique voilée. */
  tension(valeur: number): void;
}
