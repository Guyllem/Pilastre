import { ENCRES, type Encre } from '../encres.ts';
import { epaisseurTrait, finessePour } from './echelle.ts';
import { TOUR, borner, hasard, tracerRuban, type Point } from './geometrie.ts';
import type { Surface } from './surfaces/surface.ts';
import { tracerTrame } from '../trames.ts';

/** Bord extérieur du trait, juste à l'intérieur du disque de collision. */
export const BORD = 0.992;

/** Encre en surimpression qui fait l'ombre d'un astre. */
export interface Ombre {
  readonly encre: Encre;
  readonly opacite: number;
  /** Vrai si le bord s'assombrit aussi tout autour, comme celui d'une étoile. */
  readonly limbe?: boolean;
}

/** Direction de l'ombre : la lumière vient d'en haut à gauche. */
const OMBRE_X = 0.66;
const OMBRE_Y = 0.75;

/** Partie éclairée : un disque décalé vers la lumière. */
const ECLAIRE = { x: -0.31 * OMBRE_X, y: -0.31 * OMBRE_Y, rayon: 1.09 };

/** Largeur sur laquelle l'ombre se défait en points. */
const FONDU = 0.36;

/** Pas de la trame : un dixième du rayon, sans sortir de ce qu'une même presse sait imprimer, en pixels de la page. */
const PAS_DE_TRAME = { part: 0.1, min: 4.2, max: 8 };

/** Rayon, en pixels de la page, à partir duquel les accidents de l'encre se voient. */
const GRAND = 70;

/**
 * Ombre et reflet d'un astre, qui ne tournent jamais avec lui. Sur un fond de papier, le reflet est
 * invisible : il ne ferait qu'entailler les motifs.
 */
export function eclairer(ctx: CanvasRenderingContext2D, page: number, { fond, ombre }: Surface): void {
  imprimerOmbre(ctx, page, ombre);
  if (fond !== 'papier') imprimerReflet(ctx, page);
  imprimerLisere(ctx, page);
}

/** Ombre en croissant dont le bord se défait en trame. */
function imprimerOmbre(ctx: CanvasRenderingContext2D, page: number, ombre: Ombre): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, BORD - 0.01, 0, TOUR);
  ctx.clip();
  ctx.fillStyle = ENCRES[ombre.encre];
  ctx.globalAlpha = ombre.opacite;
  ctx.beginPath();
  tracerCroissant(ctx, 1, ECLAIRE.x, ECLAIRE.y, ECLAIRE.rayon);
  if (finessePour(page) > 0) {
    const pas = borner(PAS_DE_TRAME.part * page, PAS_DE_TRAME.min, PAS_DE_TRAME.max) / page;
    tracerTrame(ctx, pas, (x, y) => {
      const limbe = ombre.limbe ? 2.5 * (Math.hypot(x, y) - 0.74) : 0;
      const recul = ECLAIRE.rayon - Math.hypot(x - ECLAIRE.x, y - ECLAIRE.y);
      if (recul < -pas / 2) return 0;
      const cote = borner((x * OMBRE_X + y * OMBRE_Y + 0.05) / 0.4, 0, 1);
      return Math.max(limbe, 0.88 * cote * (1 - borner(recul / FONDU, 0, 1)) ** 1.2);
    });
  }
  ctx.fill();
  ctx.restore();
}

/** Deux coups de gouge en haut à gauche, un seul sur un petit astre. */
function imprimerReflet(ctx: CanvasRenderingContext2D, page: number): void {
  const petit = finessePour(page) === 0;
  ctx.save();
  ctx.fillStyle = ENCRES.papier;
  ctx.beginPath();
  const gouge = (rayon: number, de: number, a: number, largeur: number): void => {
    const arc = Array.from({ length: 7 }, (_, i): Point => {
      const angle = de + ((a - de) * i) / 6;
      return [Math.cos(angle) * rayon, Math.sin(angle) * rayon];
    });
    tracerRuban(ctx, arc, largeur, (t) => Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)) ** 0.7);
  };
  gouge(0.83, -2.92, -2.08, petit ? 0.17 : 0.085);
  if (!petit) gouge(0.725, -2.7, -2.34, 0.052);
  ctx.fill();
  ctx.restore();
}

/** Mince liseré de papier que laisse le calage des encres, côté lumière. */
function imprimerLisere(ctx: CanvasRenderingContext2D, page: number): void {
  if (finessePour(page) === 0) return;
  const interieur = BORD - epaisseurTrait(page);
  const jeu = Math.min(1.5 / page, 0.024);
  ctx.fillStyle = ENCRES.papier;
  ctx.beginPath();
  tracerCroissant(ctx, interieur + 0.02, jeu * 1.2, jeu * 1.4, interieur + 0.005);
  ctx.fill();
}

/**
 * Contour encré à la main : plein côté ombre, plus fin côté lumière, jamais tout à fait rond, et
 * légèrement bu par le papier quand l'astre est assez grand pour qu'on le voie.
 */
export function imprimerContour(ctx: CanvasRenderingContext2D, page: number, graine: number): void {
  const epaisseur = epaisseurTrait(page);
  const tirage = hasard(graine * 97);
  const ondes = [3, 5, 8].map((frequence) => ({ frequence, phase: tirage() * TOUR }));
  const pas = page > GRAND ? 130 : 72;
  const bavure = page > GRAND ? 0.0015 : 0;
  ctx.save();
  ctx.fillStyle = ENCRES.nuit;
  ctx.beginPath();
  ctx.arc(0, 0, BORD, 0, TOUR);
  for (let i = pas; i > 0; i--) {
    const angle = (i / pas) * TOUR;
    const main = ondes.reduce((somme, o) => somme + Math.sin(angle * o.frequence + o.phase), 0) / 3;
    const plein =
      epaisseur * (1 + 0.24 * Math.cos(angle - Math.PI / 4)) + main * 0.007 + (tirage() - 0.5) * bavure;
    const distance = BORD - Math.max(plein, 1.2 / page);
    const [x, y] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
    if (i === pas) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Manques d'encre : quelques piqûres où le papier reparaît. */
export function imprimerPiqures(ctx: CanvasRenderingContext2D, graine: number, encre: Encre): void {
  const tirage = hasard(graine * 31);
  ctx.save();
  ctx.fillStyle = ENCRES[encre];
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  for (let i = 0; i < 46; i++) {
    const angle = tirage() * TOUR;
    const distance = Math.sqrt(tirage()) * 0.96;
    const taille = 0.003 + 0.008 * tirage() ** 3;
    const [x, y] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
    ctx.moveTo(x + taille, y);
    ctx.arc(x, y, taille, 0, TOUR);
  }
  ctx.fill();
  ctx.restore();
}

/** Partie du disque centré en (0, 0) laissée à découvert par un second disque. */
function tracerCroissant(chemin: CanvasPath, rayon: number, x: number, y: number, second: number): void {
  const distance = Math.hypot(x, y);
  const axe = Math.atan2(-y, -x);
  const cosinus = (second ** 2 - rayon ** 2 - distance ** 2) / (2 * rayon * distance);
  const demi = Math.acos(borner(cosinus, -1, 1));
  const retour = Math.atan2(rayon * Math.sin(demi), rayon * Math.cos(demi) + distance);
  chemin.moveTo(Math.cos(axe - demi) * rayon, Math.sin(axe - demi) * rayon);
  chemin.arc(0, 0, rayon, axe - demi, axe + demi);
  chemin.arc(x, y, second, axe + retour, axe - retour, true);
  chemin.closePath();
}
