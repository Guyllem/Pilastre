import { TOUR, hasard, tourner, type Point } from '../geometrie.ts';

interface FormeBande {
  /** Flèche du milieu : les parallèles se courbent comme vus d'un peu au-dessus. */
  creux?: number;
  /** Amplitude des ondulations. */
  vague?: number;
  /** Rotation d'ensemble, en radians. */
  angle?: number;
}

/** Bande nuageuse d'une géante, entre deux hauteurs. */
export function tracerBande(
  chemin: CanvasPath,
  haut: number,
  bas: number,
  graine: number,
  { creux = 0.09, vague = 0.012, angle = 0 }: FormeBande = {},
): void {
  const tirage = hasard(graine);
  const pas = 40;
  const bord = (hauteur: number): Point[] => {
    const [a, b] = [tirage() * TOUR, tirage() * TOUR];
    return Array.from({ length: pas + 1 }, (_, i): Point => {
      const x = -1.05 + (2.1 * i) / pas;
      const onde = Math.sin(x * 5 + a) + 0.6 * Math.sin(x * 11 + b);
      return tourner([x, hauteur + creux * (1 - x * x) + onde * vague], angle);
    });
  };
  [...bord(haut), ...bord(bas).reverse()].forEach(([x, y], i) => {
    if (i === 0) chemin.moveTo(x, y);
    else chemin.lineTo(x, y);
  });
  chemin.closePath();
}
