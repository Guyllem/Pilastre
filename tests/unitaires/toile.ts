import { vi } from 'vitest';
import type { Niveau } from '../../src/jeu/niveaux.ts';
import type { DessinAstres, PoseAstre, Visage } from '../../src/rendu/astres/contrat.ts';

type Matrice = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

const IDENTITE: Matrice = [1, 0, 0, 1, 0, 0];

/** Geste de dessin, avec la transformation en cours à ce moment-là. */
interface Trace {
  geste: string;
  args: unknown[];
  matrice: Matrice;
}

/** Contexte de dessin factice : il ne peint rien, mais suit les transformations et note chaque geste. */
export class FauxContexte {
  readonly traces: Trace[] = [];
  #matrice: Matrice = IDENTITE;
  #pile: Matrice[] = [];

  /** Le même, vu comme un vrai contexte : tout geste inconnu est simplement noté. */
  readonly ctx = new Proxy(this as unknown as CanvasRenderingContext2D, {
    get: (_, nom: string) => {
      const connu = (this as unknown as Record<string, unknown>)[nom];
      if (typeof connu === 'function') return connu.bind(this);
      return (...args: unknown[]) => void this.traces.push({ geste: nom, args, matrice: this.#matrice });
    },
    set: () => true,
  });

  save(): void {
    this.#pile.push(this.#matrice);
  }

  restore(): void {
    this.#matrice = this.#pile.pop() ?? this.#matrice;
  }

  translate(x: number, y: number): void {
    const [a, b, c, d, e, f] = this.#matrice;
    this.#matrice = [a, b, c, d, a * x + c * y + e, b * x + d * y + f];
  }

  scale(x: number, y: number): void {
    const [a, b, c, d, e, f] = this.#matrice;
    this.#matrice = [a * x, b * x, c * y, d * y, e, f];
  }

  rotate(angle: number): void {
    const [a, b, c, d, e, f] = this.#matrice;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    this.#matrice = [a * cos + c * sin, b * cos + d * sin, c * cos - a * sin, d * cos - b * sin, e, f];
  }

  setTransform(...matrice: Matrice): void {
    this.#matrice = matrice;
  }

  getTransform(): { a: number; b: number; c: number; d: number; e: number; f: number } {
    const [a, b, c, d, e, f] = this.#matrice;
    return { a, b, c, d, e, f };
  }

  /** Points de l'écran où un geste a été fait ; ses deux premiers nombres sont sa position. */
  points(geste: string, rang = 0): { x: number; y: number }[] {
    return this.traces
      .filter((trace) => trace.geste === geste)
      .map(({ args, matrice: [a, b, c, d, e, f] }) => {
        const [x, y] = args.slice(rang) as [number, number];
        return { x: a * x + c * y + e, y: b * x + d * y + f };
      });
  }
}

/** Élément canvas factice, capable de perdre son contenu comme un vrai. */
export class FausseToile extends EventTarget {
  width = 0;
  height = 0;
  readonly contexte = new FauxContexte();

  getContext(): CanvasRenderingContext2D {
    return this.contexte.ctx;
  }
}

/** Remplace `document` le temps d'un test et rend la liste des canvas que le code a créés. */
export function installerDesToiles(): FausseToile[] {
  const toiles: FausseToile[] = [];
  const createElement = () => {
    const toile = new FausseToile();
    toiles.push(toile);
    return toile;
  };
  vi.stubGlobal('document', { createElement });
  return toiles;
}

export const VISAGE_NEUTRE: Visage = {
  ouverture: 1, rire: 0, plisse: 0, sourcils: 0, sourcilsVisibles: 0, courbe: 0.4, largeurBouche: 1,
  bouche: 0, rondeur: 0, joues: 0.5, goutte: 0, tremblement: 0,
};

/** Un astre posé sur la toile, tel que le dessin l'a reçu. */
export interface AstreDessine {
  niveau: Niveau;
  x: number;
  y: number;
  rayon: number;
  pose: PoseAstre;
}

/** Dessin d'astres factice : il note qui est posé où, sans rien peindre. */
export function dessinNote(): { dessin: DessinAstres; arrieres: AstreDessine[]; corps: AstreDessine[] } {
  const arrieres: AstreDessine[] = [];
  const corps: AstreDessine[] = [];
  const noterDans = (liste: AstreDessine[]): DessinAstres['dessinerCorps'] => (ctx, niveau, _x, _y, rayon, pose) => {
    const { e, f } = ctx.getTransform();
    liste.push({ niveau, x: e, y: f, rayon, pose });
  };
  const dessin: DessinAstres = {
    visagePour: (_, expression) => ({
      ...VISAGE_NEUTRE,
      ouverture: expression === 'sommeil' ? 0 : 1,
      rire: expression === 'sommeil' ? -1 : 0,
    }),
    dessinerArriere: noterDans(arrieres),
    dessinerCorps: noterDans(corps),
  };
  return { dessin, arrieres, corps };
}
