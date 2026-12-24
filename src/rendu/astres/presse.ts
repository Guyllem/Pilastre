import { ENCRES, SURIMPRESSIONS, type Couleur, type Encre, type Surimpression } from '../encres.ts';
import { finessePour, type Finesse } from './echelle.ts';
import { tourner, type Point } from './geometrie.ts';

/** Les quatre passages sous presse d'une étiquette. */
export type Plaque = Couleur | 'trait';

/** Écart de chaque plaque au plus fort d'une naissance, en fraction du rayon. */
const ECARTS: Readonly<Record<Plaque, Point>> = {
  jaune: [-0.2, -0.08],
  vermillon: [0.18, -0.12],
  bleu: [0.03, 0.21],
  trait: [-0.06, 0.06],
};

/** Position d'une plaque pour un registre donné : nulle quand les encres sont calées. */
export function ecartPlaque(plaque: Plaque, registre: number): Point {
  const [x, y] = ECARTS[plaque];
  return [x * registre, y * registre];
}

interface OptionsAplat {
  opacite?: number;
  /** Encre du mince liseré que laisse le calage imparfait des plaques. */
  lisere?: Encre;
}

type Tracer = (chemin: CanvasPath) => void;

/** État des plaques au moment d'imprimer. */
export interface Calage {
  readonly registre: number;
  /** Rotation déjà appliquée au contexte : les plaques, elles, se décalent dans le repère de l'écran. */
  readonly angle: number;
}

const CALE: Calage = { registre: 0, angle: 0 };

/** Imprime des aplats dans un contexte exprimé en rayons : (0, 0) au centre, 1 au bord du disque. */
export class Presse {
  readonly finesse: Finesse;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #calage: Calage;
  readonly #jeu: number;

  /** `page` est le rayon de l'astre en pixels de la page. */
  constructor(ctx: CanvasRenderingContext2D, page: number, calage = CALE) {
    this.finesse = finessePour(page);
    this.#ctx = ctx;
    this.#calage = calage;
    this.#jeu = Math.min(1.1 / page, 0.022);
  }

  /**
   * Pose un aplat à l'encre voulue. Mal calé, il laisse voir le papier réservé pour lui, et une
   * surimpression se défait en ses deux encres ; une encre translucide, elle, ne réserve rien.
   */
  aplat(plaque: Plaque, encre: Encre, tracer: Tracer, { opacite = 1, lisere }: OptionsAplat = {}): void {
    const ctx = this.#ctx;
    const decale = this.#calage.registre > 0 && opacite === 1;
    const melange = decale && this.finesse === 2 ? SURIMPRESSIONS.find(({ donne }) => donne === encre) : undefined;
    ctx.save();
    if (decale) this.#remplir('papier', tracer);
    ctx.globalAlpha = opacite;
    if (lisere && this.finesse > 0) {
      const [x, y] = this.#ecart(melange?.dessus ?? plaque);
      ctx.save();
      ctx.translate(x - this.#jeu, y - this.#jeu);
      this.#remplir(lisere, tracer);
      ctx.restore();
    }
    if (melange) this.#separer(melange, tracer);
    else {
      ctx.translate(...this.#ecart(plaque));
      this.#remplir(encre, tracer);
    }
    ctx.restore();
  }

  /** Pose les deux encres d'une surimpression : leur mélange n'apparaît que là où elles se recouvrent. */
  #separer({ dessous, dessus, donne }: Surimpression, tracer: Tracer): void {
    const ctx = this.#ctx;
    const [x, y] = this.#ecart(dessous);
    const [xDessus, yDessus] = this.#ecart(dessus);
    ctx.translate(x, y);
    this.#remplir(dessous, tracer);
    ctx.save();
    ctx.translate(xDessus - x, yDessus - y);
    this.#remplir(dessus, tracer);
    ctx.restore();
    ctx.beginPath();
    tracer(ctx);
    ctx.clip();
    ctx.translate(xDessus - x, yDessus - y);
    this.#remplir(donne, tracer);
  }

  /** Écart d'une plaque, ramené dans le repère de l'astre qui a tourné. */
  #ecart(plaque: Plaque): Point {
    return tourner(ecartPlaque(plaque, this.#calage.registre), -this.#calage.angle);
  }

  #remplir(encre: Encre, tracer: Tracer): void {
    this.#ctx.fillStyle = ENCRES[encre];
    this.#ctx.beginPath();
    tracer(this.#ctx);
    this.#ctx.fill();
  }
}
