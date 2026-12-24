import type { Niveau } from '../../../jeu/niveaux.ts';
import { ENCRES } from '../../encres.ts';
import { epaisseurTrait, finessePour } from '../echelle.ts';
import { TOUR } from '../geometrie.ts';
import { BORD, imprimerPiqures } from '../lumiere.ts';
import { Presse, type Calage } from '../presse.ts';
import { jupiter } from './jupiter.ts';
import { lune } from './lune.ts';
import { mars } from './mars.ts';
import { mercure } from './mercure.ts';
import { neptune } from './neptune.ts';
import { pluton } from './pluton.ts';
import { saturne } from './saturne.ts';
import { soleil } from './soleil.ts';
import type { Surface } from './surface.ts';
import { terre } from './terre.ts';
import { uranus } from './uranus.ts';
import { venus } from './venus.ts';

export const SURFACES: Readonly<Record<Niveau, Surface>> = {
  1: pluton,
  2: lune,
  3: mercure,
  4: mars,
  5: venus,
  6: terre,
  7: neptune,
  8: uranus,
  9: saturne,
  10: jupiter,
  11: soleil,
};

/** Imprime le fond et les détails d'un astre, rognés sous le trait. */
export function imprimerSurface(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  page: number,
  calage?: Calage,
): void {
  const surface = SURFACES[niveau];
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, BORD - epaisseurTrait(page) / 2, 0, TOUR);
  ctx.clip();
  ctx.fillStyle = ENCRES[surface.fond];
  ctx.fillRect(-1, -1, 2, 2);
  surface.imprimer(new Presse(ctx, page, calage));
  if (finessePour(page) === 2) imprimerPiqures(ctx, niveau, surface.fond === 'papier' ? 'cendre' : 'papier');
  ctx.restore();
}
