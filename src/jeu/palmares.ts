import { estNiveau, type Niveau } from './niveaux.ts';
import type { Bilan } from './sauvegarde.ts';

const TAILLE_DU_TABLEAU = 10;

/** Dernier instant qu'une date JavaScript sait représenter, en millisecondes. */
const DERNIERE_DATE = 8.64e15;

/** Une ligne du tableau des meilleures parties. */
export interface Meilleure {
  score: number;
  /** Date de fin, en millisecondes. */
  date: number;
  plusGrand: Niveau;
}

export interface Statistiques extends Omit<Bilan, 'plusGrand'> {
  parties: number;
  points: number;
  /** Plus grand astre jamais atteint, `null` avant la première partie. */
  plusGrand: Niveau | null;
}

export interface Palmares {
  meilleures: readonly Meilleure[];
  stats: Statistiques;
}

/** Ce qu'une partie terminée apporte au palmarès. */
export interface ResultatPartie extends Bilan, Meilleure {}

/** Situation d'un score face au record qui tenait avant la partie. */
export type Ecart =
  | { type: 'aucun' }
  | { type: 'premier' }
  | { type: 'egale' }
  | { type: 'battu' | 'manque'; ecart: number };

export const PALMARES_VIDE: Palmares = {
  meilleures: [],
  stats: {
    parties: 0,
    points: 0,
    fusions: 0,
    lachers: 0,
    supernovas: 0,
    objetsUtilises: 0,
    duree: 0,
    plusGrand: null,
  },
};

export function record(palmares: Palmares): number {
  return palmares.meilleures[0]?.score ?? 0;
}

export function ecartAuRecord(score: number, recordAvant: number): Ecart {
  if (score === 0) return { type: 'aucun' };
  if (recordAvant === 0) return { type: 'premier' };
  if (score === recordAvant) return { type: 'egale' };
  return score > recordAvant
    ? { type: 'battu', ecart: score - recordAvant }
    : { type: 'manque', ecart: recordAvant - score };
}

/**
 * Ajoute une partie terminée au palmarès, sans modifier l'original.
 *
 * `rang` vaut 1 pour un nouveau record, et `null` si la partie n'entre pas dans les dix meilleures.
 */
export function inscrire(palmares: Palmares, partie: ResultatPartie): { palmares: Palmares; rang: number | null } {
  const { score, date, plusGrand } = partie;
  const ligne: Meilleure = { score, date, plusGrand };
  const meilleures = classer(score > 0 ? [...palmares.meilleures, ligne] : palmares.meilleures);
  const place = meilleures.indexOf(ligne);
  const { stats } = palmares;
  return {
    palmares: {
      meilleures,
      stats: {
        parties: stats.parties + 1,
        points: stats.points + score,
        fusions: stats.fusions + partie.fusions,
        lachers: stats.lachers + partie.lachers,
        supernovas: stats.supernovas + partie.supernovas,
        objetsUtilises: stats.objetsUtilises + partie.objetsUtilises,
        duree: stats.duree + partie.duree,
        plusGrand: Math.max(stats.plusGrand ?? 0, plusGrand) as Niveau,
      },
    },
    rang: place === -1 ? null : place + 1,
  };
}

/** Relit un palmarès venu du disque ; ce qui est abîmé est écarté, le reste est gardé. */
export function lirePalmares(v: unknown): Palmares {
  const { meilleures, stats } = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const s = (typeof stats === 'object' && stats !== null ? stats : {}) as Record<string, unknown>;
  const compte = (cle: string) => (estPositif(s[cle]) ? s[cle] : 0);
  return {
    meilleures: classer(Array.isArray(meilleures) ? meilleures.filter(estMeilleure) : []),
    stats: {
      parties: compte('parties'),
      points: compte('points'),
      fusions: compte('fusions'),
      lachers: compte('lachers'),
      supernovas: compte('supernovas'),
      objetsUtilises: compte('objetsUtilises'),
      duree: compte('duree'),
      plusGrand: estNiveau(s.plusGrand) ? s.plusGrand : null,
    },
  };
}

function classer(lignes: readonly Meilleure[]): Meilleure[] {
  return [...lignes].sort((a, b) => b.score - a.score || a.date - b.date).slice(0, TAILLE_DU_TABLEAU);
}

function estPositif(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function estMeilleure(v: unknown): v is Meilleure {
  if (typeof v !== 'object' || v === null) return false;
  const { score, date, plusGrand } = v as Record<string, unknown>;
  return estPositif(score) && score > 0 && estPositif(date) && date <= DERNIERE_DATE && estNiveau(plusGrand);
}
