/** Ramène une valeur dans [0, 1] ; une valeur illisible vaut 0. */
export function borner(valeur: number): number {
  return valeur > 0 ? Math.min(valeur, 1) : 0;
}

/** Gain d'un curseur de volume : le carré suit mieux l'oreille qu'une droite. */
export function gainPerceptif(volume: number): number {
  return borner(volume) ** 2;
}

/** Inerties de la tension, en secondes : elle saisit vite et relâche lentement. */
const SAISIE = 0.6;
const RELACHE = 2.6;

/** Rapproche la tension entendue de la tension du jeu, `dt` secondes plus tard. */
export function lisserTension(valeur: number, cible: number, dt: number): number {
  return cible + (valeur - cible) * Math.exp(-dt / (cible > valeur ? SAISIE : RELACHE));
}

/** Tension en dessous de laquelle le pouls reste muet. */
const SEUIL_POULS = 0.12;

/** Le pouls du danger : `force` de 0 à 1, `periode` en secondes. */
export function battement(tension: number): { force: number; periode: number } {
  const presence = borner((tension - SEUIL_POULS) / (1 - SEUIL_POULS));
  return { force: presence * presence * (3 - 2 * presence), periode: 1.25 - 0.7 * tension };
}

/** Le voile posé sur la musique : coupure du passe-bas en hertz, et volume restant. */
export function voile(tension: number): { frequence: number; volume: number } {
  return { frequence: 3000 * 0.2 ** tension, volume: 1 - 0.4 * tension };
}

/**
 * Retient jusqu'où, et jusqu'à quand, la musique s'efface derrière les grands effets : un effet plus
 * léger ne la fait pas revenir avant l'heure. `reste` va de 0 à 1, les temps sont en secondes.
 */
export function creerEffacement(): (reste: number, instant: number, duree: number) => { reste: number; fin: number } {
  let enCours = { reste: 1, fin: -Infinity };
  return (reste, instant, duree) => {
    const fin = instant + duree;
    enCours = instant < enCours.fin ? { reste: Math.min(reste, enCours.reste), fin: Math.max(fin, enCours.fin) } : { reste, fin };
    return enCours;
  };
}
