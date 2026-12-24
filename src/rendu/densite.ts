/** Pixels d'écran par pixel de la page. Au-delà de deux, le gain ne se voit plus et chaque image coûte trop. */
export function densite(): number {
  return Math.min(2, window.devicePixelRatio || 1);
}
