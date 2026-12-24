/**
 * Les encres du jeu.
 *
 * Tout est « imprimé » comme une étiquette de boîte d'allumettes des années 60 : trois encres
 * (vermillon, jaune, bleu) sur un papier crème, posées sur un aplat de nuit. Les autres teintes ne
 * sont que des surimpressions (deux encres l'une sur l'autre) ou des trames (une encre éclaircie
 * par le papier). Aucune couleur n'existe en dehors de cette liste.
 */
export const ENCRES = {
  /** Aplat de fond, et encre du trait. */
  nuit: '#10262B',
  /** Fond du conteneur, un ton sous la nuit. */
  nuitProfonde: '#0B1C20',
  /** Filets et surfaces discrètes. */
  nuitClaire: '#2A4A4E',
  /** Papier crème : textes, réserves, reflets. */
  papier: '#F4E7CB',
  /** Papier terni : textes secondaires de l'interface. */
  papierDoux: '#C9CFBD',

  vermillon: '#E4532F',
  jaune: '#F5B52E',
  bleu: '#2E78B5',

  /** Surimpressions. */
  orange: '#EE8A2D',
  vert: '#6BA557',
  brun: '#7E3F30',

  /** Trames sur papier. */
  rose: '#EDC2A4',
  paille: '#F6D58B',
  ciel: '#63ABCF',
  opaline: '#B5DACB',
  cendre: '#9BA89F',
} as const;

export type Encre = keyof typeof ENCRES;

/** Les trois encres de couleur que l'on superpose. */
export type Couleur = 'jaune' | 'vermillon' | 'bleu';

export interface Surimpression {
  readonly dessous: Couleur;
  readonly dessus: Couleur;
  readonly donne: Encre;
}

/** Ce que donnent deux encres l'une sur l'autre. */
export const SURIMPRESSIONS: readonly Surimpression[] = [
  { dessous: 'jaune', dessus: 'vermillon', donne: 'orange' },
  { dessous: 'jaune', dessus: 'bleu', donne: 'vert' },
  { dessous: 'vermillon', dessus: 'bleu', donne: 'brun' },
];
