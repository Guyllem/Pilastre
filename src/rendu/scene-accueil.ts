import { PAS } from '../jeu/constantes.ts';
import { Monde } from '../jeu/monde.ts';
import { fiche, type Niveau } from '../jeu/niveaux.ts';
import type { DessinAstres } from './astres/contrat.ts';
import type { Zone } from './cadre.ts';
import { VieAstre } from './vie.ts';

/** Part de la case occupée par la pile, espaces entre les astres compris. */
const REMPLISSAGE = 0.7;
const SURFACE_DE_LA_PILE = 107;

/** Ordre et place des chutes, choisis pour que les onze visages restent bien en vue. */
const CHUTES: readonly (readonly [niveau: Niveau, place: number])[] = [
  [11, 0.62],
  [10, 0.1],
  [9, 0.95],
  [8, 0.36],
  [7, 0.78],
  [6, 0.12],
  [5, 0.55],
  [4, 0.9],
  [3, 0.3],
  [2, 0.68],
  [1, 0.5],
];

/** La pile vivante de l'accueil : les onze astres tombent, s'installent, et suivent le pointeur. */
export class SceneAccueil {
  readonly #dessin: DessinAstres;
  #zone: Zone = { x: 0, y: 0, largeur: 0, hauteur: 0 };
  /** Taille de la case pour laquelle la pile actuelle a été formée. */
  #formee = { largeur: 0, hauteur: 0 };
  #echelle = 1;
  #monde = new Monde();
  #vies = new Map<number, VieAstre>();
  #retard = 0;
  #pointeur: { x: number; y: number } | null = null;
  #surLaPile = false;
  /** Vrai si le pointeur a bougé depuis la dernière image. */
  #pointeurBouge = false;
  #temps = 0;

  constructor(dessin: DessinAstres) {
    this.#dessin = dessin;
  }

  /** Place la pile dans sa case. Si la case change de taille, la pile est reformée, déjà posée. */
  placer(zone: Zone): void {
    this.#zone = zone;
    const { largeur, hauteur } = this.#formee;
    if (Math.abs(largeur - zone.largeur) > 1 || Math.abs(hauteur - zone.hauteur) > 1) this.empiler(false);
  }

  /** Reforme la pile. Avec `chute`, on voit les astres tomber un à un. */
  empiler(chute: boolean): void {
    const { largeur, hauteur } = this.#zone;
    if (largeur < 10 || hauteur < 10) return;
    this.#formee = { largeur, hauteur };
    const parSurface = Math.sqrt((REMPLISSAGE * largeur * hauteur) / SURFACE_DE_LA_PILE);
    this.#echelle = Math.min(parSurface, largeur / 7.4);
    const l = largeur / this.#echelle;
    const h = hauteur / this.#echelle;
    this.#monde = new Monde(l, h);
    this.#vies.clear();
    let y = -1;
    CHUTES.forEach(([niveau, place], i) => {
      const { rayon } = fiche(niveau);
      y -= rayon * 1.7;
      const x = rayon + (l - 2 * rayon) * place;
      this.#monde.ajouter({
        id: i + 1, niveau, x, y, angle: 0, vx: 0, vy: 0, va: 0, age: 0, grace: 0, dehors: 0, chaine: 0, dort: false,
      });
    });
    if (!chute) for (let i = 0; i < 6 / PAS; i++) this.#monde.avancer(PAS);
    for (const { id, niveau, angle } of this.#monde.astres) {
      this.#vies.set(id, new VieAstre({ niveau, angle, graine: id * 31, visagePour: this.#dessin.visagePour }));
    }
  }

  /** Le pointeur, en pixels de la fenêtre, ou `null` s'il est sorti. `surLaPile` : rien ne la recouvre à cet endroit. */
  suivre(pointeur: { x: number; y: number } | null, surLaPile = false): void {
    this.#pointeur = pointeur;
    this.#surLaPile = surLaPile;
    this.#pointeurBouge = pointeur !== null;
  }

  /** Astre survolé, et point de la case où écrire son nom : sous le menton, pour ne jamais cacher le visage. */
  get survole(): { niveau: Niveau; x: number; y: number } | null {
    const astre = this.#surLaPile && this.#pointeur ? this.#trouver(this.#pointeur.x, this.#pointeur.y) : undefined;
    if (!astre) return null;
    const bas = (astre.y + astre.rayon * 0.94) * this.#echelle;
    return { niveau: astre.niveau, x: astre.x * this.#echelle, y: Math.min(bas, this.#zone.hauteur - 22) };
  }

  /** Fait sauter l'astre touché et rend son niveau. */
  chatouiller(x: number, y: number): Niveau | null {
    const astre = this.#trouver(x, y);
    if (!astre) return null;
    const cote = (x - this.#zone.x) / this.#echelle < astre.x ? 1 : -1;
    astre.pousser(cote * 2.5, -9 - 6 / astre.rayon);
    this.#vies.get(astre.id)?.ressentir('joie', 1.3);
    return astre.niveau;
  }

  avancer(dt: number): void {
    this.#temps += dt;
    this.#retard += Math.min(dt, 0.1);
    while (this.#retard >= PAS) {
      this.#retard -= PAS;
      for (const { astre, autre, force, x, y } of this.#monde.avancer(PAS)) {
        const axe = Math.atan2(y - astre.y, x - astre.x);
        this.#vies.get(astre.id)?.heurter(force * 0.8, axe);
        if (autre) this.#vies.get(autre.id)?.heurter(force * 0.6, axe);
      }
    }
    for (const astre of this.#monde.astres) {
      const cible = this.#pointeur && {
        x: (this.#pointeur.x - this.#zone.x) / this.#echelle - astre.x,
        y: (this.#pointeur.y - this.#zone.y) / this.#echelle - astre.y,
      };
      const distance = cible ? Math.hypot(cible.x, cible.y) || 1 : 1;
      const force = Math.min(1, distance / 2) * 0.95;
      this.#vies.get(astre.id)?.avancer(dt, {
        angle: astre.apparence(this.#retard / PAS).angle,
        vitesse: Math.hypot(astre.vx, astre.vy),
        regardX: cible ? (cible.x / distance) * force : Math.sin(this.#temps * 0.41 + astre.id) * 0.5,
        regardY: cible ? (cible.y / distance) * force : Math.sin(this.#temps * 0.29 + astre.id * 2) * 0.3,
        danger: 0,
        proche: false,
        attentif: this.#pointeurBouge,
      });
    }
    this.#pointeurBouge = false;
  }

  /** Dessine la pile, limitée à sa case ; `ctx` est dans le repère des pixels CSS. */
  dessiner(ctx: CanvasRenderingContext2D): void {
    const { x: zx, y: zy, largeur, hauteur } = this.#zone;
    ctx.save();
    ctx.beginPath();
    ctx.rect(zx, zy, largeur, hauteur);
    ctx.clip();
    const fraction = this.#retard / PAS;
    const places = this.#monde.astres.map((astre) => {
      const { x, y } = astre.apparence(fraction);
      return { astre, vie: this.#vies.get(astre.id)!, x: zx + x * this.#echelle, y: zy + y * this.#echelle };
    });
    for (const passe of ['dessinerArriere', 'dessinerCorps'] as const) {
      for (const { astre, vie, x, y } of places) {
        const e = vie.ecrasement;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(vie.axeEcrasement);
        ctx.scale(1 - e, 1 + e * 0.55);
        ctx.rotate(-vie.axeEcrasement);
        this.#dessin[passe](ctx, astre.niveau, 0, 0, astre.rayon * this.#echelle, vie.pose());
        ctx.restore();
      }
    }
    ctx.restore();
  }

  #trouver(xEcran: number, yEcran: number) {
    const x = (xEcran - this.#zone.x) / this.#echelle;
    const y = (yEcran - this.#zone.y) / this.#echelle;
    return this.#monde.astres.find((astre) => Math.hypot(astre.x - x, astre.y - y) < astre.rayon);
  }
}
