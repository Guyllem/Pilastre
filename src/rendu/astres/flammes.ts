import { ENCRES, type Encre } from '../encres.ts';
import { finessePour } from './echelle.ts';
import { TOUR } from './geometrie.ts';
import { ecartPlaque, type Plaque } from './presse.ts';

interface Couronne {
  readonly plaque: Plaque;
  readonly encre: Encre;
  /** Hauteur des langues au-dessus du disque. */
  readonly hauteur: number;
  /** Demi-largeur au pied. */
  readonly demi: number;
  /** Décalage angulaire, en langues. */
  readonly decalage: number;
  /** Ampleur de l'ondulation. */
  readonly onde: number;
}

/** De longues langues rouges qui ondulent, et entre elles de petites pointes orangées. */
const COURONNES: readonly Couronne[] = [
  { plaque: 'vermillon', encre: 'vermillon', hauteur: 0.33, demi: 0.15, decalage: 0, onde: 0.075 },
  { plaque: 'jaune', encre: 'orange', hauteur: 0.19, demi: 0.135, decalage: 0.5, onde: 0.03 },
];

/** Les langues prennent racine sous le corps. */
const PIED = 0.94;

/** Mailles d'un bord de langue, du pied à la pointe. */
const MAILLES = 5;

/** Couronne du Soleil ; `page` est son rayon en pixels de la page. */
export function dessinerFlammes(
  ctx: CanvasRenderingContext2D,
  page: number,
  trait: number,
  angle: number,
  temps: number,
  registre: number,
): void {
  const minuscule = finessePour(page) === 0;
  const nombre = minuscule ? 10 : 14;
  const ampleur = minuscule ? 1.25 : 1;
  ctx.save();
  ctx.lineWidth = trait * 1.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ENCRES.nuit;
  for (const couronne of COURONNES) {
    ctx.save();
    ctx.translate(...ecartPlaque(couronne.plaque, registre));
    ctx.beginPath();
    for (let i = 0; i < nombre; i++) {
      const axe = angle + ((i + couronne.decalage) / nombre) * TOUR;
      tracerLangue(ctx, couronne, ampleur, axe, temps * 1.9 + i * 2.3);
    }
    ctx.stroke();
    ctx.fillStyle = ENCRES[couronne.encre];
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** Langue de feu dressée sur un axe : ventrue au pied, effilée au bout, parcourue d'une onde. */
function tracerLangue(chemin: CanvasPath, couronne: Couronne, ampleur: number, axe: number, phase: number): void {
  const [c, s] = [Math.cos(axe), Math.sin(axe)];
  const hauteur = couronne.hauteur * ampleur * (1 + 0.09 * Math.sin(phase * 0.7)) + 1 - PIED;
  const pointer = (maille: number, cote: number): [number, number] => {
    const t = maille / MAILLES;
    const largeur = couronne.demi * ampleur * (1 - t) * (1 + 0.62 * Math.sin(Math.PI * t));
    const x = PIED + t * hauteur;
    const y = cote * largeur + couronne.onde * t * Math.sin(4.2 * t - phase);
    return [x * c - y * s, x * s + y * c];
  };
  chemin.moveTo(...pointer(0, -1));
  tracerBord(chemin, (maille) => pointer(maille, -1));
  tracerBord(chemin, (maille) => pointer(MAILLES - maille, 1));
  chemin.closePath();
}

/** Suit un bord d'une extrémité à l'autre en adoucissant les mailles intermédiaires. */
function tracerBord(chemin: CanvasPath, pointer: (maille: number) => [number, number]): void {
  let [x, y] = pointer(1);
  for (let maille = 2; maille < MAILLES; maille++) {
    const [sx, sy] = pointer(maille);
    chemin.quadraticCurveTo(x, y, (x + sx) / 2, (y + sy) / 2);
    [x, y] = [sx, sy];
  }
  chemin.quadraticCurveTo(x, y, ...pointer(MAILLES));
}
