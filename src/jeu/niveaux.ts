/** Rang d'un astre dans l'ordre des fusions, de 1 (Pluton) à 11 (Soleil). */
export type Niveau = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export interface FicheAstre {
  readonly niveau: Niveau;
  readonly nom: string;
  /** Nom précédé de son article, pour les phrases (« la Lune », « Mars »). */
  readonly nomAvecArticle: string;
  /** Rayon de collision, en unités du monde (le conteneur en fait 10 de large). */
  readonly rayon: number;
  /** Points rapportés par la fusion qui crée cet astre. */
  readonly points: number;
}

export const NIVEAU_MAX = 11;

/** Seuls les cinq plus petits astres peuvent être lâchés par le joueur. */
export const NIVEAU_MAX_LACHABLE = 5;

/** Bonus de la supernova, quand deux Soleils fusionnent et disparaissent. */
export const POINTS_SUPERNOVA = 1000;

const FICHES: readonly FicheAstre[] = [
  { niveau: 1, nom: 'Pluton', nomAvecArticle: 'Pluton', rayon: 0.38, points: 0 },
  { niveau: 2, nom: 'Lune', nomAvecArticle: 'la Lune', rayon: 0.5, points: 1 },
  { niveau: 3, nom: 'Mercure', nomAvecArticle: 'Mercure', rayon: 0.64, points: 3 },
  { niveau: 4, nom: 'Mars', nomAvecArticle: 'Mars', rayon: 0.8, points: 6 },
  { niveau: 5, nom: 'Vénus', nomAvecArticle: 'Vénus', rayon: 0.98, points: 10 },
  { niveau: 6, nom: 'Terre', nomAvecArticle: 'la Terre', rayon: 1.18, points: 15 },
  { niveau: 7, nom: 'Neptune', nomAvecArticle: 'Neptune', rayon: 1.42, points: 21 },
  { niveau: 8, nom: 'Uranus', nomAvecArticle: 'Uranus', rayon: 1.68, points: 28 },
  { niveau: 9, nom: 'Saturne', nomAvecArticle: 'Saturne', rayon: 2, points: 36 },
  { niveau: 10, nom: 'Jupiter', nomAvecArticle: 'Jupiter', rayon: 2.42, points: 45 },
  { niveau: 11, nom: 'Soleil', nomAvecArticle: 'le Soleil', rayon: 2.95, points: 55 },
];

export const TOUS_LES_NIVEAUX: readonly Niveau[] = FICHES.map((fiche) => fiche.niveau);

/** Donne la fiche d'un astre à partir de son niveau. */
export function fiche(niveau: Niveau): FicheAstre {
  return FICHES[niveau - 1]!;
}

/** Vérifie qu'une valeur venue de l'extérieur (sauvegarde) est bien un niveau. */
export function estNiveau(valeur: unknown): valeur is Niveau {
  return Number.isInteger(valeur) && (valeur as number) >= 1 && (valeur as number) <= NIVEAU_MAX;
}
