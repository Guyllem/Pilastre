import { ENCRES } from '../../encres.ts';
import { TOUR, borner, melanger } from '../geometrie.ts';
import { BOUCHE, type Trace } from './trace.ts';

/** Deux lèvres qui partagent leurs coins ; les hauteurs sont celles de leurs poignées de Bézier. */
interface Levres {
  readonly demi: number;
  readonly coin: number;
  readonly haut: number;
  readonly bas: number;
}

/** Bouche unique, du simple trait au grand rire, à la moue ou au petit « o ». */
export function dessinerBouche(trace: Trace): void {
  const { ctx, visage, caractere, trait, finesse, loupe } = trace;
  const { courbe, bouche, largeurBouche } = visage;
  const rond = visage.rondeur * borner(bouche * 4, 0, 1);
  const sens = courbe * (1 - rond);
  const demi = BOUCHE.demi * largeurBouche * melanger(1, 0.62, rond);
  const hauteur = BOUCHE.hauteur * bouche;
  const fleche = 0.085 * sens * melanger(0.7, 1, borner(largeurBouche, 0, 1));
  const levres: Levres = {
    demi,
    coin: demi * melanger(0.42, 1, borner(hauteur / 0.1, 0, 1)),
    haut: (fleche - (hauteur * (1 - sens)) / 2) / 0.75,
    bas: (fleche + (hauteur * (1 + sens)) / 2) / 0.75,
  };

  ctx.save();
  ctx.translate(0, BOUCHE.y * melanger(1, loupe, 0.5) - fleche * 0.5);
  ctx.scale(loupe, loupe);
  ctx.rotate(caractere.rictus);
  ctx.fillStyle = ENCRES.nuit;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineWidth = trait;
  if (visage.plisse > 0.5 && bouche > 0.05 && finesse > 0 && (caractere.dents || caractere.quenotte)) {
    serrerLesDents(ctx, demi, 0.055 + bouche * 0.1, trait, caractere.quenotte ? 3 : 4);
    ctx.restore();
    return;
  }
  tracerLevres(ctx, levres);
  ctx.fill();
  if (hauteur > 0.11 && finesse > 0) {
    ctx.save();
    ctx.clip();
    remplirBouche(ctx, levres, hauteur, caractere.dents === true && rond < 0.5 && courbe > 0.3);
    ctx.restore();
    tracerLevres(ctx, levres);
  }
  ctx.stroke();
  if (caractere.quenotte) dessinerQuenotte(ctx, demi * 0.48, levres.haut * 0.6, trait);
  ctx.restore();
}

function tracerLevres(ctx: CanvasRenderingContext2D, { demi, coin, haut, bas }: Levres): void {
  ctx.beginPath();
  ctx.moveTo(-demi, 0);
  ctx.bezierCurveTo(-coin, haut, coin, haut, demi, 0);
  ctx.bezierCurveTo(coin, bas, -coin, bas, -demi, 0);
  ctx.closePath();
}

/** Langue, et rangée de dents pour les rieurs ; l'appelant rogne au contour des lèvres. */
function remplirBouche(ctx: CanvasRenderingContext2D, levres: Levres, hauteur: number, dents: boolean): void {
  const { demi, coin, haut, bas } = levres;
  ctx.fillStyle = ENCRES.vermillon;
  ctx.beginPath();
  ctx.ellipse(0, bas * 0.75, demi * 0.62, hauteur * 0.42, 0, 0, TOUR);
  ctx.fill();
  if (!dents) return;
  const dent = hauteur * 0.5;
  ctx.fillStyle = ENCRES.papier;
  ctx.beginPath();
  ctx.moveTo(-demi, -hauteur);
  ctx.lineTo(-demi, dent);
  ctx.bezierCurveTo(-coin, haut + dent, coin, haut + dent, demi, dent);
  ctx.lineTo(demi, -hauteur);
  ctx.fill();
}

/** Grimace d'un dur à cuire sous le choc : deux rangées de dents bien serrées. */
function serrerLesDents(
  ctx: CanvasRenderingContext2D,
  demi: number,
  hauteur: number,
  trait: number,
  nombre: number,
): void {
  ctx.fillStyle = ENCRES.papier;
  ctx.lineWidth = trait * 0.9;
  ctx.beginPath();
  ctx.roundRect(-demi, -hauteur, demi * 2, hauteur * 2, Math.min(hauteur, demi) * 0.62);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = trait * 0.5;
  ctx.beginPath();
  ctx.moveTo(-demi, 0);
  ctx.lineTo(demi, 0);
  for (let i = 1; i < nombre; i++) {
    const x = -demi + (i / nombre) * demi * 2;
    ctx.moveTo(x, -hauteur);
    ctx.lineTo(x, hauteur);
  }
  ctx.stroke();
}

/** La petite dent de Mars, qui dépasse toujours de la lèvre. */
function dessinerQuenotte(ctx: CanvasRenderingContext2D, x: number, y: number, trait: number): void {
  ctx.beginPath();
  ctx.moveTo(x - 0.042, y);
  ctx.quadraticCurveTo(x - 0.028, y + 0.075, x + 0.008, y + 0.115);
  ctx.quadraticCurveTo(x + 0.04, y + 0.07, x + 0.046, y);
  ctx.closePath();
  ctx.fillStyle = ENCRES.papier;
  ctx.fill();
  ctx.lineWidth = trait * 0.55;
  ctx.stroke();
}
