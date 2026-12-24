import type { Niveau } from '../jeu/niveaux.ts';
import type { DessinAstres, Expression } from './astres/contrat.ts';
import { densite } from './densite.ts';
import { VieAstre } from './vie.ts';

/** Le canvas déborde de la boîte pour laisser voir anneaux et flammes. */
const DEBORD = 2.1;

/**
 * Un astre vivant dans la page : ordre des fusions, règles, scores, fin de partie.
 *
 * `element` prend la taille que lui donne la feuille de style ; le disque de l'astre la remplit.
 */
export class Vignette {
  readonly element = document.createElement('span');
  readonly #canvas = document.createElement('canvas');
  readonly #dessin: DessinAstres;
  readonly #mesure: ResizeObserver;
  #vie: VieAstre;
  #niveau: Niveau;
  #taille = 0;

  constructor(dessin: DessinAstres, niveau: Niveau, graine = niveau * 13) {
    this.#dessin = dessin;
    this.#niveau = niveau;
    this.#vie = this.#naitre(graine);
    this.element.className = 'vignette';
    this.element.dataset.niveau = String(niveau);
    this.element.setAttribute('aria-hidden', 'true');
    this.element.append(this.#canvas);
    this.#mesure = new ResizeObserver(() => {
      this.#taille = this.element.clientWidth;
      this.avancer(0);
    });
    this.#mesure.observe(this.element);
  }

  get niveau(): Niveau {
    return this.#niveau;
  }

  /** Montre un autre astre. */
  changer(niveau: Niveau): void {
    if (niveau === this.#niveau) return;
    this.#niveau = niveau;
    this.element.dataset.niveau = String(niveau);
    this.#vie = this.#naitre(niveau * 13);
    this.avancer(0);
  }

  ressentir(expression: Expression, duree: number): void {
    this.#vie.ressentir(expression, duree);
  }

  avancer(dt: number, regardX = 0, regardY = 0): void {
    this.#vie.avancer(dt, { angle: 0, vitesse: 0, regardX, regardY, danger: 0, proche: false, attentif: true });
    this.#dessiner();
  }

  liberer(): void {
    this.#mesure.disconnect();
  }

  #naitre(graine: number): VieAstre {
    return new VieAstre({ niveau: this.#niveau, graine, visagePour: this.#dessin.visagePour });
  }

  #dessiner(): void {
    if (this.#taille < 2) return;
    const dpr = densite();
    const pixels = 2 * Math.ceil((this.#taille * DEBORD * dpr) / 2);
    const cote = pixels / dpr;
    if (this.#canvas.width !== pixels) {
      this.#canvas.width = this.#canvas.height = pixels;
      this.#canvas.style.width = this.#canvas.style.height = `${cote}px`;
      this.#canvas.style.margin = `${-cote / 2}px`;
    }
    const ctx = this.#canvas.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cote, cote);
    const pose = this.#vie.pose();
    this.#dessin.dessinerArriere(ctx, this.#niveau, cote / 2, cote / 2, this.#taille / 2, pose);
    this.#dessin.dessinerCorps(ctx, this.#niveau, cote / 2, cote / 2, this.#taille / 2, pose);
  }
}
