import type { Visage } from '../contrat.ts';
import { ENCRES } from '../../encres.ts';
import { TOUR, borner, melanger } from '../geometrie.ts';
import { pastille, type Trace } from './trace.ts';

/** Goutte de sueur qui perle à la tempe et tremblote. */
export function dessinerSueur({ ctx, visage, trait, temps }: Trace): void {
  const taille = 0.14 * melanger(0.5, 1, visage.goutte);
  const y = -0.34 + visage.goutte * 0.05 * (1 + Math.sin(temps * 5));
  dessinerGoutte(ctx, 0.6, y, taille, trait * 0.8);
  pastille(ctx, 0.6 - taille * 0.25, y + taille * 0.25, taille * 0.2, 'papier');
}

/** Une larme au coin de chaque œil, pour qui pleure au lieu de transpirer. */
export function dessinerLarmes({ ctx, visage, trait }: Trace): void {
  const taille = 0.055 + 0.035 * visage.goutte;
  for (const cote of [-1, 1]) dessinerGoutte(ctx, cote * 0.39, 0.2, taille, trait * 0.62);
}

function dessinerGoutte(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, trait: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - t);
  ctx.bezierCurveTo(x + t * 0.2, y - t * 0.4, x + t * 0.72, y - t * 0.1, x + t * 0.72, y + t * 0.32);
  ctx.bezierCurveTo(x + t * 0.72, y + t * 1.05, x - t * 0.72, y + t * 1.05, x - t * 0.72, y + t * 0.32);
  ctx.bezierCurveTo(x - t * 0.72, y - t * 0.1, x - t * 0.2, y - t * 0.4, x, y - t);
  ctx.closePath();
  ctx.fillStyle = ENCRES.ciel;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineWidth = trait;
  ctx.fill();
  ctx.stroke();
}

/**
 * Part de la bulle de sommeil déjà gonflée, de 0 à 1. Des paupières closes ne suffisent pas : il faut
 * aussi la bouche et les yeux d'un dormeur, sinon elle surgirait à chaque clignement.
 */
export function gonflementDeLaBulle({ ouverture, rondeur, rire }: Visage): number {
  const dort = borner((-rire * rondeur - 0.6) / 0.4, 0, 1);
  return dort * borner(1 - ouverture * 10, 0, 1);
}

/** Bulle qui enfle et se dégonfle au coin de la bouche, au rythme du souffle. */
export function dessinerBulle({ ctx, visage, trait, temps }: Trace): void {
  const rayon = gonflementDeLaBulle(visage) * (0.085 + 0.03 * Math.sin(temps * 1.6));
  if (rayon < 0.02) return;
  const [x, y] = [0.1 + rayon * 0.8, 0.29 - rayon * 0.3];
  ctx.globalAlpha = 0.8;
  pastille(ctx, x, y, rayon, 'ciel');
  ctx.globalAlpha = 1;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineWidth = trait * 0.6;
  ctx.beginPath();
  ctx.arc(x, y, rayon, 0, TOUR);
  ctx.stroke();
  pastille(ctx, x - rayon * 0.32, y - rayon * 0.36, rayon * 0.24, 'papier');
}
