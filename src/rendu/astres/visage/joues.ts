import type { Encre } from '../../encres.ts';
import { borner, tourner, type Point } from '../geometrie.ts';
import { gravure, poserGravure } from '../gravures.ts';
import { ecartPlaque } from '../presse.ts';
import { JOUE, pastille, type Trace } from './trace.ts';

/** Les joues suivent la plaque vermillon, et glissent moins que les yeux. */
export function dessinerJoues(trace: Trace): void {
  const { ctx, visage, caractere, finesse, angle, glisse, loupe, ecran, registre } = trace;
  const force = borner(visage.joues, 0, 1);
  if (force < 0.03) return;
  const [vx, vy] = ecartPlaque('vermillon', registre);
  const [tx, ty] = ecartPlaque('trait', registre);
  const [dx, dy] = tourner([vx - tx, vy - ty], -angle);
  const rayon = JOUE.rayon * loupe;
  const encre = caractere.joues ?? 'vermillon';
  ctx.globalAlpha = finesse === 2 ? force : force * 0.7;
  for (const cote of [-1, 1]) {
    const centre: Point = [cote * JOUE.x + dx - glisse[0] * 0.4, JOUE.y + dy - glisse[1] * 0.4];
    if (finesse < 2) pastille(ctx, ...centre, rayon * 0.9, encre);
    else poserGravure(ctx, gravure(`joue-${encre}`, ecran * rayon, (c) => imprimerJoue(c, encre)), ...centre, rayon);
  }
  ctx.globalAlpha = 1;
}

/** Une joue : un voile d'encre et, par-dessus, une trame de dix-neuf points. */
function imprimerJoue(ctx: CanvasRenderingContext2D, encre: Encre): void {
  ctx.globalAlpha = 0.38;
  pastille(ctx, 0, 0, 0.9, encre);
  ctx.globalAlpha = 1;
  const pas = 0.4;
  for (let ligne = -2; ligne <= 2; ligne++) {
    const nombre = 5 - Math.abs(ligne);
    for (let i = 0; i < nombre; i++) {
      const x = (i - (nombre - 1) / 2) * pas;
      const y = ligne * pas * 0.866;
      pastille(ctx, x, y, pas * (0.46 - 0.18 * Math.hypot(x, y)), encre);
    }
  }
}
