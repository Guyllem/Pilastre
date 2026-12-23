/** Courbes d'animation : toutes prennent et rendent une valeur entre 0 et 1. */

export const borner = (valeur: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, valeur));

/** Arrivée franche puis freinage long. */
export const freiner = (t: number): number => 1 - (1 - t) ** 3;

/** Départ lent puis accélération. */
export const accelerer = (t: number): number => t ** 3;

/** Dépasse un peu la cible avant de s'y poser. */
export const depasser = (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

/** Part de l'intervalle [debut, fin] déjà parcourue, bornée entre 0 et 1. */
export const portion = (t: number, debut: number, fin: number): number =>
  borner((t - debut) / (fin - debut), 0, 1);

export const melanger = (a: number, b: number, t: number): number => a + (b - a) * t;
