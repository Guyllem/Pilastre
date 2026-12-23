import { DUREE_ONDE, HAUTEUR, LARGEUR } from './constantes.ts';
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

function lireAstre(v: unknown): AstreSauve | null {
  if (!estObjet(v)) return null;
  const { id, niveau, x, y, angle, vx, vy, va, age, grace, dehors, chaine, dort } = v;
  const valide =
    estCompte(id) &&
    estNiveau(niveau) &&
    estNombre(x, -1, LARGEUR + 1) &&
    estNombre(y, -60, HAUTEUR + 1) &&
    estNombre(angle, -1e6, 1e6) &&
    estNombre(vx, -500, 500) &&
    estNombre(vy, -500, 500) &&
    estNombre(va, -5000, 5000) &&
    estNombre(age, 0, 1e7) &&
    estNombre(grace, -1, 1e7) &&
    estNombre(dehors, 0, 60) &&
    estCompte(chaine) &&
    typeof dort === 'boolean';
  return valide ? { id, niveau, x, y, angle, vx, vy, va, age, grace, dehors, chaine, dort } : null;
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
  if (!estObjet(v) || v.version !== 1 || !Array.isArray(v.astres)) return null;

  const astres = v.astres.map(lireAstre);
  const objets = lireReserve(v.objets);
  const bilan = lireBilan(v.bilan);
  if (!astres.every((a) => a !== null) || !objets || !bilan) return null;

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
    hasard,
    bilan,
    finie,
  };
}
