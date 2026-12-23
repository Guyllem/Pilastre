import type { Niveau } from '../../../jeu/niveaux.ts';
import type { PoseAstre } from '../contrat.ts';
import { ENCRES, type Encre } from '../../encres.ts';
import { epaisseurTrait, finessePour, type Tailles } from '../echelle.ts';
import { borner, melanger, tourner, type Point } from '../geometrie.ts';
import { gravure, poserGravure } from '../gravures.ts';
import { ecartPlaque } from '../presse.ts';
import { dessinerBouche } from './bouche.ts';
import { CARACTERES } from './caracteres.ts';
import { GLISSEMENT, JOUE, pastille, type Trace } from './trace.ts';
import { dessinerOeil, dessinerSourcil } from './yeux.ts';

/** Dessine le visage. Le contexte est centré sur l'astre, en rayons, sans rotation. */
export function dessinerVisage(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  { page, ecran }: Tailles,
  pose: PoseAstre,
  registre: number,
): void {
  const caractere = CARACTERES[niveau];
  const { visage, temps } = pose;
  const angle = pose.angle + caractere.inclinaison;
  const [regardX, regardY] = tourner([pose.regardX, pose.regardY], -angle);
  const grossi = 0.3 * borner((34 - page) / 22, 0, 1);
  const trace: Trace = {
    ctx,
    visage,
    caractere,
    finesse: finessePour(page),
    trait: epaisseurTrait(page) / (1 + grossi),
    angle,
    glisse: [(regardX + caractere.regard[0]) * GLISSEMENT, (regardY + caractere.regard[1]) * GLISSEMENT],
    loupe: 1 + grossi,
    ecartement: 1 + grossi * 0.35,
  };
  const tremble = visage.tremblement * 0.016;
  const [traitX, traitY] = ecartPlaque('trait', registre);

  ctx.save();
  ctx.translate(traitX + tremble * Math.sin(temps * 61), traitY + tremble * Math.sin(temps * 47 + 1));
  ctx.rotate(angle);
  ctx.translate(...trace.glisse);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  dessinerJoues(trace, ecran, registre);
  dessinerOeil(trace, -1);
  dessinerOeil(trace, 1);
  dessinerSourcil(trace, -1);
  dessinerSourcil(trace, 1);
  dessinerBouche(trace);
  if (caractere.grainDeBeaute && trace.finesse > 0) pastille(ctx, 0.23, 0.34, 0.026, 'nuit');
  if (visage.goutte > 0.05) dessinerGoutte(trace, temps);
  ctx.restore();
}

/** Les joues suivent la plaque vermillon, et glissent moins que les yeux. */
function dessinerJoues(trace: Trace, ecran: number, registre: number): void {
  const { ctx, visage, caractere, finesse, angle, glisse, loupe } = trace;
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

/** Goutte de sueur qui perle à la tempe et tremblote. */
function dessinerGoutte({ ctx, visage, trait }: Trace, temps: number): void {
  const t = 0.14 * melanger(0.5, 1, visage.goutte);
  ctx.save();
  ctx.translate(0.6, -0.34 + visage.goutte * 0.05 * (1 + Math.sin(temps * 5)));
  ctx.beginPath();
  ctx.moveTo(0, -t);
  ctx.bezierCurveTo(t * 0.2, -t * 0.4, t * 0.72, -t * 0.1, t * 0.72, t * 0.32);
  ctx.bezierCurveTo(t * 0.72, t * 1.05, -t * 0.72, t * 1.05, -t * 0.72, t * 0.32);
  ctx.bezierCurveTo(-t * 0.72, -t * 0.1, -t * 0.2, -t * 0.4, 0, -t);
  ctx.closePath();
  ctx.fillStyle = ENCRES.ciel;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineWidth = trait * 0.8;
  ctx.fill();
  ctx.stroke();
  pastille(ctx, -t * 0.25, t * 0.25, t * 0.2, 'papier');
  ctx.restore();
}
