/**
 * Trame de points à 45° sur le carré qui entoure le disque de rayon 1. `densite` rend la part d'encre
 * voulue en chaque point : 0 laisse le papier nu, à 1 les points se touchent, à 2 ils se fondent en aplat.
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
      const rayon = (pas / 2) * Math.sqrt(Math.min(2, part));
      chemin.moveTo(x + rayon, y);
      chemin.arc(x, y, rayon, 0, Math.PI * 2);
    }
  }
}
