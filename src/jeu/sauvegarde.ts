import { DELAI_DEFLAGRATION, DUREE_ONDE, HAUTEUR, LARGEUR } from './constantes.ts';
import { NIVEAU_MAX_LACHABLE, estNiveau, type Niveau } from './niveaux.ts';
import { MAX_PAR_OBJET, OBJETS, type Reserve } from './objets.ts';

export interface AstreSauve {
  id: number;
  niveau: Niveau;
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  va: number;
  /** Secondes depuis l'apparition. */
  age: number;
  /** Sursis restant avant de compter pour la limite. */
  grace: number;
  /** Temps déjà passé au-dessus de la limite. */
  dehors: number;
  /** Rang dans la réaction en chaîne qui l'a créé, 0 s'il a été lâché. */
  chaine: number;
  /** Au repos dans la simulation. */
  dort: boolean;
  /** Astre identique avec lequel sa fusion est promise. */
  promis: number | null;
}

/** Un astre immobile qui vient d'apparaître ; il reste à dire lequel, et où. */
export const ASTRE_NEUF = {
  angle: 0,
  vx: 0,
  vy: 0,
  va: 0,
  age: 0,
  grace: 0,
  dehors: 0,
  chaine: 0,
  dort: false,
  promis: null,
} as const satisfies Omit<AstreSauve, 'id' | 'niveau' | 'x' | 'y'>;

/** Supernova en train de s'effondrer : ses points sont acquis, son souffle est à venir. */
export interface Effondrement {
  x: number;
  y: number;
  /** Temps restant avant la déflagration. */
  reste: number;
}

export interface Bilan {
  plusGrand: Niveau;
  fusions: number;
  lachers: number;
  supernovas: number;
  objetsUtilises: number;
  /** Temps de jeu en secondes. */
  duree: number;
}

export interface SauvegardePartie {
  version: 1;
  astres: AstreSauve[];
  prochainId: number;
  score: number;
  courant: Niveau | null;
  suivant: Niveau;
  /** Temps restant avant que le satellite tienne l'astre suivant. */
  attente: number;
  visee: number;
  objets: Reserve;
  /** Indice du prochain palier de score. */
  palier: number;
  /** Position dans l'ordre des objets rendus. */
  tour: number;
  /** Temps restant de l'onde gravitationnelle. */
  onde: number;
  effondrements: Effondrement[];
  hasard: number;
  bilan: Bilan;
  finie: boolean;
}

type Inconnu = Record<string, unknown>;

const estObjet = (v: unknown): v is Inconnu => typeof v === 'object' && v !== null && !Array.isArray(v);

const estNombre = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

const estCompte = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number =>
  Number.isInteger(v) && estNombre(v, 0, max);

const estLachable = (v: unknown): v is Niveau => estNiveau(v) && v <= NIVEAU_MAX_LACHABLE;

const estAbscisse = (v: unknown): v is number => estNombre(v, -1, LARGEUR + 1);

const estOrdonnee = (v: unknown): v is number => estNombre(v, -60, HAUTEUR + 1);

function lireAstre(v: unknown): AstreSauve | null {
  if (!estObjet(v)) return null;
  const { id, niveau, x, y, angle, vx, vy, va, age, grace, dehors, chaine, dort, promis } = v;
  const valide =
    estCompte(id) &&
    estNiveau(niveau) &&
    estAbscisse(x) &&
    estOrdonnee(y) &&
    estNombre(angle, -1e6, 1e6) &&
    estNombre(vx, -500, 500) &&
    estNombre(vy, -500, 500) &&
    estNombre(va, -5000, 5000) &&
    estNombre(age, 0, 1e7) &&
    estNombre(grace, -1, 1e7) &&
    estNombre(dehors, 0, 60) &&
    estCompte(chaine) &&
    typeof dort === 'boolean' &&
    (promis === null || estCompte(promis));
  return valide ? { id, niveau, x, y, angle, vx, vy, va, age, grace, dehors, chaine, dort, promis } : null;
}

function lireEffondrement(v: unknown): Effondrement | null {
  if (!estObjet(v)) return null;
  const { x, y, reste } = v;
  return estAbscisse(x) && estOrdonnee(y) && estNombre(reste, 0, DELAI_DEFLAGRATION) ? { x, y, reste } : null;
}

function lireReserve(v: unknown): Reserve | null {
  if (!estObjet(v) || !OBJETS.every((objet) => estCompte(v[objet], MAX_PAR_OBJET))) return null;
  return { meteorite: v.meteorite as number, etoile: v.etoile as number, onde: v.onde as number };
}

function lireBilan(v: unknown): Bilan | null {
  if (!estObjet(v)) return null;
  const { plusGrand, fusions, lachers, supernovas, objetsUtilises, duree } = v;
  const valide =
    estNiveau(plusGrand) &&
    estCompte(fusions) &&
    estCompte(lachers) &&
    estCompte(supernovas) &&
    estCompte(objetsUtilises) &&
    estNombre(duree, 0, 1e9);
  return valide ? { plusGrand, fusions, lachers, supernovas, objetsUtilises, duree } : null;
}

/**
 * Vérifie une partie lue sur le disque, champ par champ.
 *
 * Rend une copie propre, ou `null` si quoi que ce soit est incohérent : mieux vaut proposer une
 * nouvelle partie que planter sur une sauvegarde abîmée.
 */
export function lireSauvegarde(v: unknown): SauvegardePartie | null {
  if (!estObjet(v) || v.version !== 1 || !Array.isArray(v.astres) || !Array.isArray(v.effondrements)) return null;

  const astres = v.astres.map(lireAstre);
  const effondrements = v.effondrements.map(lireEffondrement);
  const objets = lireReserve(v.objets);
  const bilan = lireBilan(v.bilan);
  if (!astres.every((a) => a !== null) || !effondrements.every((e) => e !== null) || !objets || !bilan) return null;

  const { prochainId, score, courant, suivant, attente, visee, palier, tour, onde, hasard, finie } = v;
  const ids = new Set(astres.map((a) => a.id));
  const valide =
    estCompte(prochainId) &&
    ids.size === astres.length &&
    astres.every((a) => a.id < prochainId) &&
    estCompte(score) &&
    (courant === null || estLachable(courant)) &&
    estLachable(suivant) &&
    estNombre(attente, 0, 60) &&
    estNombre(visee, 0, LARGEUR) &&
    estCompte(palier) &&
    estCompte(tour) &&
    estNombre(onde, 0, DUREE_ONDE) &&
    estCompte(hasard, 0xffffffff) &&
    typeof finie === 'boolean';
  if (!valide) return null;

  return {
    version: 1,
    astres,
    prochainId,
    score,
    courant,
    suivant,
    attente,
    visee,
    objets,
    palier,
    tour,
    onde,
    effondrements,
    hasard,
    bilan,
    finie,
  };
}
