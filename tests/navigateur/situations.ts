import { HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche, type Niveau } from '../../src/jeu/niveaux.ts';
import { Partie } from '../../src/jeu/partie.ts';
import type { SauvegardePartie } from '../../src/jeu/sauvegarde.ts';

type Pose = readonly [niveau: Niveau, x: number, y: number];

/** Partie préparée, au format de sauvegarde du jeu. */
export function situation(astres: readonly Pose[], reste: Partial<SauvegardePartie> = {}): SauvegardePartie {
  const base = Partie.nouvelle(11).exporter();
  return {
    ...base,
    prochainId: astres.length + 1,
    astres: astres.map(([niveau, x, y], i) => ({
      id: i + 1, niveau, x, y, angle: 0, vx: 0, vy: 0, va: 0, age: 9, grace: 0, dehors: 0, chaine: 0, dort: false,
    })),
    bilan: { ...base.bilan, lachers: astres.length, plusGrand: 6 },
    ...reste,
  };
}

const auFond = (niveau: Niveau, x: number): Pose => [niveau, x, HAUTEUR - fiche(niveau).rayon];

/** Quatre astres différents, bien séparés, posés au fond. */
export const QUATRE_ASTRES: readonly Pose[] = [auFond(4, 1.2), auFond(6, 3.8), auFond(3, 6.2), auFond(5, 8.6)];

/**
 * Partie dont un astre dépasse de la boîte depuis 1,9 seconde : la défaite est imminente. Deux Plutons
 * qui se touchent apportent aussitôt le point qui manque pour regagner un objet.
 */
export function auBordDeLaDefaite(reste: Partial<SauvegardePartie> = {}): SauvegardePartie {
  const partie = situation([auFond(10, 2.6), auFond(9, 7.8), [6, 5.2, 0.6], auFond(1, 4.9), auFond(1, 5.64)], { score: 249, ...reste });
  partie.astres[2]!.dehors = 1.9;
  partie.bilan.plusGrand = 10;
  return partie;
}

/** Une pile réelle, obtenue en jouant, arrêtée juste avant que la boîte déborde. */
export function boitePleine(): SauvegardePartie {
  return structuredClone((pile ??= empilerJusquAuBord()));
}

let pile: SauvegardePartie | null = null;

function empilerJusquAuBord(): SauvegardePartie {
  let avant = Partie.nouvelle(21).exporter();
  const partie = Partie.reprendre(avant);
  for (let i = 0; !partie.finie && partie.danger === 0; i++) {
    avant = partie.exporter();
    partie.viser((i * 3.7) % LARGEUR);
    partie.lacher();
    for (let t = 0; t < 45; t++) partie.avancer(1 / 30);
  }
  return avant;
}
