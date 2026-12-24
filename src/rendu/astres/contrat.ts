import type { Niveau } from '../../jeu/niveaux.ts';

/** Ce que ressent un astre ; chaque émotion se mélange à son caractère propre. */
export type Expression =
  | 'calme'
  | 'joie'
  | 'surprise'
  | 'choc'
  | 'curiosite'
  | 'inquietude'
  | 'panique'
  | 'sommeil';

/**
 * Réglages d'un visage. Toutes les valeurs s'interpolent : passer d'une expression à une autre
 * revient à glisser d'un jeu de réglages vers un autre.
 */
export interface Visage {
  /** Ouverture des paupières : 0 fermées (simple trait courbe), 1 normales, 1,3 écarquillées. */
  ouverture: number;
  /** Courbure du trait quand l'œil est fermé : +1 œil rieur (∩), -1 œil endormi (∪). */
  rire: number;
  /** Yeux plissés en chevrons (> <), 0 à 1. */
  plisse: number;
  /** Inclinaison des sourcils : +1 inquiets (intérieur relevé), -1 fâchés (intérieur baissé). */
  sourcils: number;
  /** Présence des sourcils, 0 à 1. */
  sourcilsVisibles: number;
  /** Courbure de la bouche : +1 grand sourire, 0 droite, -1 moue. */
  courbe: number;
  /** Largeur de la bouche, 1 = normale. */
  largeurBouche: number;
  /** Ouverture de la bouche : 0 simple trait, 1 grande ouverte. */
  bouche: number;
  /** Forme de la bouche ouverte : 0 demi-lune rieuse, 1 petit « o ». */
  rondeur: number;
  /** Intensité des joues, 0 à 1. */
  joues: number;
  /** Goutte de sueur, 0 à 1. */
  goutte: number;
  /** Tremblement du visage, 0 à 1. */
  tremblement: number;
}

export interface PoseAstre {
  /** Rotation visible du corps et du visage, en radians. L'ombre et le reflet ne tournent jamais. */
  angle: number;
  /** Direction du regard dans le repère de l'écran, chaque axe entre -1 et 1. */
  regardX: number;
  regardY: number;
  visage: Visage;
  /** Horloge de l'astre en secondes, pour ses détails vivants (flammes du Soleil…). */
  temps: number;
  /** Écart entre les encres : 0 calage normal, 1 encres franchement séparées (naissance). */
  registre: number;
}

/**
 * Contrat du dessin des astres.
 *
 * Le dessin se fait en deux passes sur toute la pile : d'abord tous les arrière-plans, puis tous
 * les corps. Un anneau ou une flamme ne masque donc jamais un voisin.
 */
export interface DessinAstres {
  /** Compose le visage d'un astre pour une expression donnée, caractère propre compris. */
  visagePour(niveau: Niveau, expression: Expression): Visage;

  /** Ce qui déborde du disque de collision : anneaux, flammes. Ne fait rien pour les autres. */
  dessinerArriere(
    ctx: CanvasRenderingContext2D,
    niveau: Niveau,
    x: number,
    y: number,
    rayon: number,
    pose: PoseAstre,
  ): void;

  /** Le corps, l'ombre, le visage et la partie avant de l'anneau, contenus dans le disque. */
  dessinerCorps(
    ctx: CanvasRenderingContext2D,
    niveau: Niveau,
    x: number,
    y: number,
    rayon: number,
    pose: PoseAstre,
  ): void;
}
