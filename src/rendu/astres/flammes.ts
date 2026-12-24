import { ENCRES } from '../encres.ts';
import { finessePour } from './echelle.ts';
import { TOUR, type Point } from './geometrie.ts';
import { ecartPlaque } from './presse.ts';

/** Les langues prennent racine sous le corps, qui les recouvre ensuite. */
const PIED = 0.9;

/** Hauteur au-dessus du disque, et largeur rapportée à la place de chacune. */
const GRANDE = { hauteur: 0.33, largeur: 1.2 };
const PETITE = { hauteur: 0.2, largeur: 1 };

/** Ce qu'une langue occupe de sa propre forme : tout pour le bord, moins pour le cœur, plus droit. */
interface Part {
  readonly hauteur: number;
  readonly largeur: number;
  readonly penche: number;
}

const BORD: Part = { hauteur: 1, largeur: 1, penche: 1 };
const COEUR: Part = { hauteur: 0.6, largeur: 0.6, penche: 0.42 };

/** Couronne du Soleil : des langues de feu à deux tons, toutes couchées du même côté, qui ondulent. */
export function dessinerFlammes(
  ctx: CanvasRenderingContext2D,
  page: number,
  trait: number,
  angle: number,
  temps: number,
  registre: number,
): void {
  const nombre = finessePour(page) === 0 ? 10 : 14;
  ctx.save();
  ctx.translate(...ecartPlaque('vermillon', registre));
  ctx.rotate(angle);
  tracerCouronne(ctx, nombre, temps, BORD);
  ctx.lineWidth = trait * 1.1;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ENCRES.nuit;
  ctx.stroke();
  ctx.fillStyle = ENCRES.vermillon;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(...ecartPlaque('jaune', registre));
  ctx.rotate(angle);
  tracerCouronne(ctx, nombre, temps, COEUR);
  ctx.fillStyle = ENCRES.orange;
  ctx.fill();
  ctx.restore();
}

function tracerCouronne(ctx: CanvasRenderingContext2D, nombre: number, temps: number, part: Part): void {
  const place = TOUR / nombre;
  ctx.beginPath();
  for (let i = 0; i < nombre; i++) {
    const { hauteur, largeur } = i % 2 === 0 ? GRANDE : PETITE;
    const phase = i * 2.4;
    const souffle = 1 + 0.12 * Math.sin(temps * 1.7 + phase);
    const penche = place * (0.34 + 0.15 * Math.sin(temps * 1.2 + phase * 1.3));
    tracerLangue(ctx, i * place, {
      hauteur: hauteur * souffle * part.hauteur,
      largeur: (place / 2) * largeur * part.largeur,
      penche: penche * part.penche,
    });
  }
}

/** Langue ventrue d'un côté, creusée de l'autre, la pointe couchée ; largeur et penchant en radians. */
function tracerLangue(chemin: CanvasPath, axe: number, { hauteur: h, largeur: l, penche }: Part): void {
  const point = (rayon: number, ecart: number): Point => [
    Math.cos(axe + ecart) * rayon,
    Math.sin(axe + ecart) * rayon,
  ];
  chemin.moveTo(...point(PIED, -l));
  chemin.bezierCurveTo(
    ...point(1 + h * 0.3, -l * 1.02),
    ...point(1 + h * 0.72, -l * 0.42 + penche * 0.3),
    ...point(1 + h, penche),
  );
  chemin.bezierCurveTo(...point(1 + h * 0.6, l * 0.16 + penche * 0.35), ...point(1 + h * 0.2, l * 0.5), ...point(PIED, l));
  chemin.closePath();
}
