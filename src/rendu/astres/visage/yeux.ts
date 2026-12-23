import type { Visage } from '../contrat.ts';
import { ENCRES } from '../../encres.ts';
import { TOUR, borner, melanger, tourner } from '../geometrie.ts';
import type { Caractere } from './caracteres.ts';
import { GLISSEMENT, OEIL, pastille, type Trace } from './trace.ts';

/** Rapport des poignées de Bézier qui dessinent un quart d'ellipse. */
const QUART = 0.5523;

/** Les yeux et les sourcils devancent un peu le reste du visage dans la direction du regard. */
const AVANCE = 0.3;

/** Côté du visage : -1 à gauche, 1 à droite. Chaque œil est dessiné coin extérieur vers les x positifs. */
type Cote = 1 | -1;

/** Un œil ouvert : la région comprise entre deux demi-ellipses de hauteurs signées. */
interface Amande {
  readonly rx: number;
  readonly haut: number;
  readonly bas: number;
}

/** Ouverture d'un œil. Chez qui fait des clins d'œil, la joie rouvre peu à peu l'œil gauche. */
export function ouvertureDeLOeil({ ouverture, rire, plisse }: Visage, { clin }: Caractere, cote: Cote): number {
  if (!clin || cote === 1) return ouverture;
  return melanger(ouverture, 0.95, borner((rire - 0.3) / 0.7, 0, 1) * (1 - plisse));
}

/**
 * Fermer l'œil ramène ses deux bords sur une même courbe : vers le haut pour un œil rieur, vers le
 * bas pour un œil endormi. Plissé, il se referme puis se casse en chevron.
 */
export function dessinerOeil(trace: Trace, cote: Cote): void {
  const { ctx, visage, caractere, trait, glisse, loupe, ecartement } = trace;
  ctx.save();
  ctx.translate(cote * OEIL.x * ecartement + glisse[0] * AVANCE, OEIL.y + glisse[1] * AVANCE);
  ctx.scale(cote * loupe, loupe);
  ctx.fillStyle = ENCRES.nuit;
  ctx.strokeStyle = ENCRES.nuit;

  if (visage.plisse > 0.5) {
    dessinerChevron(trace, (visage.plisse - 0.5) * 2);
    ctx.restore();
    return;
  }

  const ouverture = ouvertureDeLOeil(visage, caractere, cote);
  const ouvert = borner(ouverture, 0, 1) * (1 - 2 * visage.plisse);
  const ampleur = 1 + Math.max(0, ouverture - 1);
  const ry = OEIL.ry * ampleur;
  const pli = -visage.rire * ry * 0.62;
  const amande: Amande = {
    rx: OEIL.rx * melanger(1.22, ampleur, ouvert),
    haut: melanger(pli, -ry, ouvert),
    bas: melanger(pli, ry, ouvert),
  };

  ctx.rotate(caractere.pente * (1 - ouvert));
  ctx.translate(0, -pli * 0.5 * (1 - ouvert));
  ctx.beginPath();
  ctx.moveTo(-amande.rx, 0);
  tracerArche(ctx, amande.rx, amande.haut, 1);
  tracerArche(ctx, amande.rx, amande.bas, -1);
  ctx.closePath();
  ctx.fill();
  const lourdeur = caractere.paupiere ? borner(Math.min((ouvert - 0.05) / 0.2, (0.72 - ouvert) / 0.1), 0, 1) : 0;
  if (ouvert < 1) {
    const plein = melanger(melanger(1.15, 0.35, ouvert), 0.3, lourdeur);
    ctx.lineWidth = trait * plein * borner((1 - ouvert) / 0.12, 0, 1);
    ctx.stroke();
  }
  if (lourdeur > 0) dessinerPaupiere(trace, amande, lourdeur);
  if (caractere.cils) dessinerCils(trace, amande);
  if (visage.tremblement > 0.05) dessinerBlanc(trace, amande);
  else if (ouvert > 0.32) dessinerEclats(trace, cote, amande, ampleur * borner((ouvert - 0.32) / 0.08, 0, 1));
  ctx.restore();
}

/** Sourcil au pinceau : relevé par la surprise et du côté où l'astre regarde, abaissé par la colère. */
export function dessinerSourcil(trace: Trace, cote: Cote): void {
  const { ctx, visage, caractere, trait, finesse, glisse, loupe, ecartement } = trace;
  const presence = borner(visage.sourcilsVisibles, 0, 1);
  if (presence < 0.08 || (finesse === 0 && Math.abs(visage.sourcils) < 0.4)) return;
  const fronce = Math.max(0, -visage.sourcils);
  const attention = Math.max(0, (cote * glisse[0]) / GLISSEMENT) * 0.035;
  const surprise = Math.max(0, visage.ouverture - 1) * 0.28;
  const leve = caractere.front + (cote === 1 ? caractere.malice : 0) + attention + surprise - fronce * 0.045;
  const demi = 0.115 * melanger(0.6, 1, presence);
  const plein = trait * 1.35 * presence;
  const arche = 0.035 * (1 - fronce * 0.8);

  ctx.save();
  ctx.translate(
    cote * (OEIL.x - fronce * 0.015) * ecartement + glisse[0] * AVANCE,
    OEIL.y - (OEIL.ry + 0.085 + leve) * loupe + glisse[1] * AVANCE,
  );
  ctx.scale(cote * loupe, loupe);
  ctx.rotate(visage.sourcils * 0.42);
  ctx.beginPath();
  ctx.moveTo(-demi, 0);
  ctx.quadraticCurveTo(0, -arche - plein, demi, plein * 0.2);
  ctx.quadraticCurveTo(0, -arche + plein * 0.7, -demi, plein * 0.5);
  ctx.closePath();
  ctx.fillStyle = ENCRES.nuit;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineWidth = trait * 0.45;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Lourde paupière : un trait effilé qui déborde de l'œil, et le pli de la peau au-dessus. `part` va de 0 à 1. */
function dessinerPaupiere({ ctx, trait }: Trace, { rx, haut }: Amande, part: number): void {
  const large = rx * melanger(1, 1.36, part);
  ctx.beginPath();
  ctx.moveTo(-large, 0);
  ctx.quadraticCurveTo(0, haut * 2 - trait * 1.5 * part, large, 0);
  ctx.quadraticCurveTo(0, haut * 2 + trait * 1.1 * part, -large, 0);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = trait * 0.6 * part;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.8, haut - 0.075);
  ctx.quadraticCurveTo(0, haut - 0.125, rx * 0.8, haut - 0.075);
  ctx.stroke();
}

/** Yeux exorbités par la panique : le blanc gagne, la pupille rétrécit. */
function dessinerBlanc({ ctx, visage, trait }: Trace, { rx, haut, bas }: Amande): void {
  const part = borner(visage.tremblement, 0, 1);
  const milieu = (haut + bas) / 2;
  const demi = (bas - haut) / 2;
  const cerne = trait * 0.55;
  ctx.fillStyle = ENCRES.papier;
  ctx.beginPath();
  ctx.ellipse(0, milieu, Math.max(0, rx * part - cerne), Math.max(0, demi * part - cerne), 0, 0, TOUR);
  ctx.fill();
  ctx.fillStyle = ENCRES.nuit;
  ctx.beginPath();
  ctx.ellipse(0, milieu, rx * melanger(1, 0.36, part), demi * melanger(1, 0.34, part), 0, 0, TOUR);
  ctx.fill();
}

/** Réserves de papier dans l'œil, toujours du côté de la lumière ; deux pour un regard rêveur. */
function dessinerEclats(trace: Trace, cote: Cote, { rx, haut, bas }: Amande, ampleur: number): void {
  const { ctx, angle, caractere } = trace;
  const milieu = (haut + bas) / 2;
  const demi = (bas - haut) / 2;
  const taille = 0.04 * ampleur * borner(demi / OEIL.ry + 0.15, 0.5, 1);
  const [lx, ly] = tourner([-0.33, -0.42], -angle);
  const x = cote * lx * rx * (caractere.louche && cote === 1 ? -1 : 1);
  pastille(ctx, x, milieu + ly * demi, taille, 'papier');
  if (caractere.songeur) pastille(ctx, -x, milieu - ly * demi, taille * 0.5, 'papier');
}

/** Œil plissé, la pointe vers le nez. */
function dessinerChevron({ ctx, trait }: Trace, force: number): void {
  const { rx, ry } = OEIL;
  ctx.lineWidth = trait * 1.25;
  ctx.beginPath();
  ctx.moveTo(rx * 1.05, -ry * 0.72 * force);
  ctx.lineTo(-rx * 0.95, 0);
  ctx.lineTo(rx * 1.05, ry * 0.72 * force);
  ctx.stroke();
}

/** Cils recourbés au coin extérieur : [degrés depuis le coin, longueur]. */
const CILS = [
  [2, 0.075],
  [27, 0.085],
  [52, 0.07],
] as const;
const CIL_UNIQUE = [[24, 0.11]] as const;

function dessinerCils({ ctx, trait, finesse }: Trace, { rx, haut }: Amande): void {
  const sens = haut > 0 ? 1 : -1;
  ctx.lineWidth = trait * 0.72;
  ctx.beginPath();
  for (const [degres, longueur] of finesse === 0 ? CIL_UNIQUE : CILS) {
    const angle = (degres * Math.PI) / 180;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const [x, y] = [c * rx * 0.94, s * haut * 0.94];
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + c * longueur * 0.75,
      y + sens * s * longueur * 0.35,
      x + c * longueur * 0.95,
      y + sens * (s * longueur * 0.8 + 0.035),
    );
  }
  ctx.stroke();
}

/** Demi-ellipse de hauteur signée, de gauche à droite (sens 1) ou de droite à gauche (sens -1). */
function tracerArche(ctx: CanvasRenderingContext2D, rx: number, hauteur: number, sens: 1 | -1): void {
  const x = rx * sens;
  ctx.bezierCurveTo(-x, hauteur * QUART, -x * QUART, hauteur, 0, hauteur);
  ctx.bezierCurveTo(x * QUART, hauteur, x, hauteur * QUART, x, 0);
}
