import { fiche, type Niveau } from '../jeu/niveaux.ts';
import type { Ecart } from '../jeu/palmares.ts';

const NOMBRES = new Intl.NumberFormat('fr-FR');

/** Nombre à la française : 12 480. */
export const nombre = (valeur: number): string => NOMBRES.format(Math.round(valeur));

/** Accord au pluriel : `accorder(1, 'point')` donne « 1 point ». */
export const accorder = (valeur: number, mot: string, pluriel = `${mot}s`): string =>
  `${nombre(valeur)}\u00a0${Math.abs(valeur) >= 2 ? pluriel : mot}`;

/** Ce que le joueur doit savoir quand le jeu ne tient plus qu'en mémoire. */
export const RIEN_NE_S_ENREGISTRE = 'Ce navigateur refuse d’enregistrer des données : la partie et les scores seront perdus à la fermeture.';

/** Durée lisible : « 42 s », « 12 min », « 3 h 05 ». */
export function duree(secondes: number): string {
  if (secondes < 59.5) return `${Math.round(secondes)}\u00a0s`;
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes}\u00a0min`;
  return `${Math.floor(minutes / 60)}\u00a0h\u00a0${String(minutes % 60).padStart(2, '0')}`;
}

/** Date et heure d'une partie : « 23 déc. 2026 à 21:04 ». */
export function dateDePartie(date: number): string {
  const instant = new Date(date);
  const jour = instant.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const heure = instant.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${jour} à\u00a0${heure}`;
}

export function phraseEcart(ecart: Ecart): string {
  switch (ecart.type) {
    case 'battu':
      return `Record battu de ${accorder(ecart.ecart, 'point')}`;
    case 'manque':
      return `À ${accorder(ecart.ecart, 'point')} du record`;
    case 'egale':
      return 'Record égalé, au point près';
    case 'premier':
      return 'Premier score inscrit';
    case 'aucun':
      return 'Aucune fusion cette fois';
  }
}

/** Plus grand astre d'une partie, avec ses supernovas s'il y en a eu. */
export function phraseApogee(plusGrand: Niveau, supernovas: number): string {
  const phrase = `Plus grand astre atteint : ${fiche(plusGrand).nomAvecArticle}`;
  return supernovas > 0 ? `${phrase}, et ${accorder(supernovas, 'supernova')}` : phrase;
}

/** Place au tableau des scores, ou rien si la partie n'y entre pas. */
export function rangEnToutesLettres(rang: number | null): string {
  if (rang === null) return '';
  return rang === 1 ? 'Meilleure partie' : `${rang}e meilleure partie`;
}
