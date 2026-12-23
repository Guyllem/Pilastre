import type { Niveau } from '../../jeu/niveaux.ts';
import { ENCRES, type Encre } from '../encres.ts';
import { TOUR } from './geometrie.ts';
import { BORD, imprimerContour, imprimerOmbre, imprimerReflet } from './lumiere.ts';
import { ecartPlaque, type Plaque } from './presse.ts';
import { SURFACES, imprimerSurface } from './surfaces/index.ts';

const COULEURS = ['jaune', 'vermillon', 'bleu'] as const;

/** Ce que donnent deux encres l'une sur l'autre. */
const SURIMPRESSIONS: readonly (readonly [Plaque, Plaque, Encre])[] = [
  ['jaune', 'vermillon', 'orange'],
  ['jaune', 'bleu', 'vert'],
  ['vermillon', 'bleu', 'brun'],
];

/** Les détails se décalent un peu moins que les fonds, pour rester lisibles. */
const RETENUE = 0.6;

/**
 * Naissance d'un astre : les trois encres arrivent décalées, se surimpriment deux à deux sur les
 * bords, et l'astre n'apparaît que là où elles se superposent toutes. Le trait suit de son côté.
 */
export function imprimerNaissance(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  page: number,
  angle: number,
  registre: number,
): void {
  for (const encre of COULEURS) {
    tracerPlaque(ctx, encre, registre);
    ctx.fillStyle = ENCRES[encre];
    ctx.fill();
  }
  for (const [dessous, dessus, encre] of SURIMPRESSIONS) {
    ctx.save();
    tracerPlaque(ctx, dessous, registre);
    ctx.clip();
    tracerPlaque(ctx, dessus, registre);
    ctx.fillStyle = ENCRES[encre];
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  for (const encre of COULEURS) {
    tracerPlaque(ctx, encre, registre);
    ctx.clip();
  }
  ctx.save();
  ctx.rotate(angle);
  imprimerSurface(ctx, niveau, page, { registre: registre * RETENUE, angle });
  ctx.restore();
  imprimerOmbre(ctx, page, SURFACES[niveau].ombre);
  imprimerReflet(ctx, page);
  ctx.restore();

  ctx.save();
  ctx.translate(...ecartPlaque('trait', registre));
  imprimerContour(ctx, page, niveau);
  ctx.restore();
}

/** Disque plein d'une encre, à la position de sa plaque. */
function tracerPlaque(ctx: CanvasRenderingContext2D, plaque: Plaque, registre: number): void {
  const [x, y] = ecartPlaque(plaque, registre);
  ctx.beginPath();
  ctx.arc(x, y, BORD - 0.02, 0, TOUR);
}
