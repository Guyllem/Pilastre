import type { Surface } from './surface.ts';

/** Un disque de feu nu, simplement tramé vers le bord : le reste est dans la couronne. */
export const soleil: Surface = {
  fond: 'jaune',
  ombre: { encre: 'orange', opacite: 0.95, limbe: true },
  imprimer() {},
};
