import { tracerTrame } from '../trames.ts';
import type { Surface } from './surface.ts';

/** Un disque de feu nu, simplement tramé vers le bord : le reste est dans la couronne. */
export const soleil: Surface = {
  fond: 'jaune',
  ombre: { encre: 'orange', opacite: 0.95 },
  imprimer(presse) {
    if (presse.finesse === 0) return;
    presse.aplat('vermillon', 'orange', (c) =>
      tracerTrame(c, 0.1, (x, y) => Math.max(0, (Math.hypot(x, y) - 0.74) / 0.32) * 0.8),
    );
  },
};
