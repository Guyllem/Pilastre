import { TOUR } from './geometrie.ts';

/**
 * Trame de points à 45° sur tout le disque. `densite` rend la part d'encre voulue en chaque point, de
 * 0 (papier nu) à 1 (points assez gros pour se toucher).
 */
export function tracerTrame(
  chemin: CanvasPath,
  pas: number,
  densite: (x: number, y: number) => number,
): void {
  const lignes = Math.ceil(2 / pas);
  for (let ligne = -lignes; ligne <= lignes; ligne++) {
    const y = (ligne * pas) / 2;
    const decale = ligne % 2 === 0 ? 0 : pas / 2;
    for (let x = decale - Math.ceil(1 / pas) * pas; x <= 1; x += pas) {
      const part = densite(x, y);
      if (part <= 0.02) continue;
      const rayon = (pas / 2) * Math.sqrt(Math.min(1, part));
      chemin.moveTo(x + rayon, y);
      chemin.arc(x, y, rayon, 0, TOUR);
    }
  }
}
