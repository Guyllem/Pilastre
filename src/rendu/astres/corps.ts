import type { Niveau } from '../../jeu/niveaux.ts';
import type { PoseAstre } from './contrat.ts';
import { aUnAnneau, dessinerAnneau, dessinerAnneauAvant } from './anneaux.ts';
import { epaisseurTrait, mesurer } from './echelle.ts';
import { dessinerFlammes } from './flammes.ts';
import { borner } from './geometrie.ts';
import { gravure, poserGravure } from './gravures.ts';
import { imprimerContour, imprimerOmbre, imprimerReflet } from './lumiere.ts';
import { imprimerNaissance } from './naissance.ts';
import { SURFACES, imprimerSurface } from './surfaces/index.ts';
import { dessinerVisage } from './visage/index.ts';

const SOLEIL = 11;

/** Sous ce rayon en pixels d'écran, il n'y a plus rien à voir ni à graver. */
const INVISIBLE = 0.5;

/** Ce qui déborde du disque : flammes du Soleil, anneaux d'Uranus et de Saturne. */
export function dessinerArriere(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  x: number,
  y: number,
  rayon: number,
  pose: PoseAstre,
): void {
  if (niveau !== SOLEIL && !aUnAnneau(niveau)) return;
  const { page, ecran } = mesurer(ctx, rayon);
  if (ecran < INVISIBLE) return;
  const trait = epaisseurTrait(page);
  const registre = borner(pose.registre, 0, 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rayon, rayon);
  if (niveau === SOLEIL) dessinerFlammes(ctx, page, trait, pose.angle, pose.temps, registre);
  else dessinerAnneau(ctx, niveau, pose.angle, trait, registre);
  ctx.restore();
}

/** Le corps, sa lumière, la partie avant de son anneau et son visage. */
export function dessinerCorps(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  x: number,
  y: number,
  rayon: number,
  pose: PoseAstre,
): void {
  const tailles = mesurer(ctx, rayon);
  const { page, ecran } = tailles;
  if (ecran < INVISIBLE) return;
  const registre = borner(pose.registre, 0, 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rayon, rayon);
  if (registre > 0) imprimerNaissance(ctx, niveau, page, pose.angle, registre);
  else {
    ctx.save();
    ctx.rotate(pose.angle);
    poserGravure(ctx, gravure(`surface-${niveau}`, ecran, (c) => imprimerSurface(c, niveau, page)));
    ctx.restore();
    poserGravure(ctx, gravure(`lumiere-${niveau}`, ecran, (c) => imprimerLumiere(c, niveau, page)));
  }
  if (aUnAnneau(niveau)) dessinerAnneauAvant(ctx, niveau, pose.angle, epaisseurTrait(page), registre);
  dessinerVisage(ctx, niveau, tailles, pose, registre);
  ctx.restore();
}

/** Tout ce qui ne tourne jamais avec l'astre. */
function imprimerLumiere(ctx: CanvasRenderingContext2D, niveau: Niveau, page: number): void {
  imprimerOmbre(ctx, page, SURFACES[niveau].ombre);
  imprimerReflet(ctx, page);
  imprimerContour(ctx, page, niveau);
}
