import type { Point } from '../geometrie.ts';

const DEGRE = Math.PI / 180;

/**
 * Projette des positions (longitude, latitude) sur un globe vu de face. Ce qui passe derrière est
 * ramené sur le bord, pour que les terres se referment proprement.
 */
export function globe(longitude: number, latitude: number): (lieu: Point) => Point {
  const penche = latitude * DEGRE;
  return ([lon, lat]) => {
    const l = (lon - longitude) * DEGRE;
    const h = lat * DEGRE;
    const x = Math.cos(h) * Math.sin(l);
    const y = Math.cos(penche) * Math.sin(h) - Math.sin(penche) * Math.cos(h) * Math.cos(l);
    const face = Math.sin(penche) * Math.sin(h) + Math.cos(penche) * Math.cos(h) * Math.cos(l);
    const rejet = face >= 0 ? 1 : 1.04 / (Math.hypot(x, y) || 1);
    return [x * rejet, -y * rejet];
  };
}
