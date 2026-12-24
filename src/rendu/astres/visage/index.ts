import type { Niveau } from '../../../jeu/niveaux.ts';
import type { PoseAstre } from '../contrat.ts';
import { epaisseurTrait, finessePour, type Tailles } from '../echelle.ts';
import { borner, tourner } from '../geometrie.ts';
import { ecartPlaque } from '../presse.ts';
import { dessinerBulle, dessinerLarmes, dessinerSueur } from './accessoires.ts';
import { dessinerBouche } from './bouche.ts';
import { CARACTERES } from './caracteres.ts';
import { dessinerJoues } from './joues.ts';
import { GLISSEMENT, pastille, type Trace } from './trace.ts';
import { dessinerOeil, dessinerSourcil } from './yeux.ts';

/**
 * Dessine le visage. Le contexte est centré sur l'astre, en rayons, sans rotation.
 *
 * `intercaler` dessine ce qui passe devant les joues mais jamais devant le regard : l'avant d'un anneau.
 */
export function dessinerVisage(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  { page, ecran }: Tailles,
  pose: PoseAstre,
  registre: number,
  intercaler: () => void,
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
    ecran,
    temps,
    registre,
    trait: epaisseurTrait(page) / (1 + grossi),
    angle,
    glisse: [(regardX + caractere.regard[0]) * GLISSEMENT, (regardY + caractere.regard[1]) * GLISSEMENT],
    loupe: 1 + grossi,
    ecartement: 1 + grossi * 0.35,
  };
  dansLeVisage(trace, dessinerJoues);
  intercaler();
  dansLeVisage(trace, dessinerTraits);
}

/** Se place dans le repère du visage, tremblement compris, le temps d'un dessin. */
function dansLeVisage(trace: Trace, dessiner: (trace: Trace) => void): void {
  const { ctx, visage, temps, registre, angle, glisse } = trace;
  const tremble = visage.tremblement * 0.016;
  const [x, y] = ecartPlaque('trait', registre);
  ctx.save();
  ctx.translate(x + tremble * Math.sin(temps * 61), y + tremble * Math.sin(temps * 47 + 1));
  ctx.rotate(angle);
  ctx.translate(...glisse);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  dessiner(trace);
  ctx.restore();
}

function dessinerTraits(trace: Trace): void {
  const { ctx, visage, caractere, finesse } = trace;
  dessinerOeil(trace, -1);
  dessinerOeil(trace, 1);
  dessinerSourcil(trace, -1);
  dessinerSourcil(trace, 1);
  dessinerBouche(trace);
  if (caractere.grainDeBeaute && finesse > 0) pastille(ctx, 0.23, 0.34, 0.026, 'nuit');
  if (visage.goutte > 0.05) (caractere.larmes ? dessinerLarmes : dessinerSueur)(trace);
  if (caractere.bulle) dessinerBulle(trace);
}
