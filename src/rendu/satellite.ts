import { borner, melanger, parPetitsPas } from './courbes.ts';
import { ENCRES } from './encres.ts';

const CORPS = 0.4;
const ECART_AU_SOMMET = 0.42;

/**
 * Le petit satellite qui porte l'astre à lâcher.
 *
 * Il penche dans les virages, ses antennes traînent derrière lui, et ses deux bras s'ouvrent quand
 * il lâche.
 */
export class Satellite {
  x = 5;
  #vitesse = 0;
  #antennes = 0;
  #antennesVitesse = 0;
  /** Ouverture des bras : 0 refermés sur l'astre, 1 grands ouverts. */
  #ouverture = 0;
  #recul = 0;
  #rayonTenu = 0.5;

  /** Place le satellite sans transition (début de partie, reprise). */
  poser(x: number, rayonTenu: number): void {
    this.x = x;
    this.#rayonTenu = rayonTenu;
  }

  lacher(): void {
    this.#ouverture = 1;
    this.#recul = 1;
  }

  avancer(dt: number, cible: number, rayonTenu: number | null): void {
    const avant = this.x;
    this.x += (cible - this.x) * (1 - Math.exp(-dt * 42));
    const vitesse = dt > 0 ? (this.x - avant) / dt : 0;
    this.#vitesse += (borner(vitesse, -30, 30) - this.#vitesse) * (1 - Math.exp(-dt * 12));

    parPetitsPas(dt, (pas) => {
      const appel = -this.#vitesse * 0.028 - this.#antennes;
      this.#antennesVitesse += (appel * 190 - this.#antennesVitesse * 13) * pas;
      this.#antennes += this.#antennesVitesse * pas;
    });

    const ouvert = rayonTenu === null ? 1 : 0;
    this.#ouverture += (ouvert - this.#ouverture) * (1 - Math.exp(-dt * 15));
    this.#recul *= Math.exp(-dt * 9);
    if (rayonTenu !== null) this.#rayonTenu += (rayonTenu - this.#rayonTenu) * (1 - Math.exp(-dt * 16));
  }

  /**
   * Dessine dans le repère du monde. `y` est la hauteur du centre de l'astre tenu ; `taille` rétrécit
   * le satellite autour de ce centre, comme s'il s'éloignait.
   */
  dessiner(ctx: CanvasRenderingContext2D, y: number, temps: number, taille = 1): void {
    const rayon = this.#rayonTenu;
    const flottement = Math.sin(temps * 1.7) * 0.035;
    ctx.save();
    ctx.translate(this.x, y);
    ctx.scale(taille, taille);
    ctx.translate(0, flottement - rayon - ECART_AU_SOMMET - this.#recul * 0.28);
    ctx.rotate(borner(this.#vitesse * 0.011, -0.24, 0.24));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    this.#dessinerLesAntennes(ctx);
    this.#dessinerLesBras(ctx, rayon);
    this.#dessinerLeCorps(ctx);
    ctx.restore();
  }

  #dessinerLesAntennes(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = ENCRES.papier;
    ctx.lineWidth = 0.055;
    for (const [angle, longueur] of [
      [-2.55, 0.95],
      [-2.05, 1.1],
      [-1.09, 1.1],
      [-0.59, 0.95],
    ] as const) {
      const a = angle + this.#antennes * 0.5;
      const bout = angle + this.#antennes * 1.7;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * CORPS * 0.8, Math.sin(angle) * CORPS * 0.8);
      ctx.quadraticCurveTo(
        Math.cos(a) * longueur * 0.7,
        Math.sin(a) * longueur * 0.7,
        Math.cos(bout) * longueur,
        Math.sin(bout) * longueur,
      );
      ctx.stroke();
      ctx.fillStyle = ENCRES.jaune;
      ctx.beginPath();
      ctx.arc(Math.cos(bout) * longueur, Math.sin(bout) * longueur, 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Deux pinces qui épousent le haut de l'astre, quelle que soit sa taille. */
  #dessinerLesBras(ctx: CanvasRenderingContext2D, rayon: number): void {
    const centre = rayon + ECART_AU_SOMMET;
    const prise = melanger(1.02, 0.52, borner((rayon - 0.38) / 0.6, 0, 1));
    ctx.strokeStyle = ENCRES.papier;
    ctx.lineWidth = 0.1;
    for (const cote of [-1, 1]) {
      ctx.save();
      ctx.translate(cote * 0.16, CORPS * 0.72);
      ctx.rotate(-cote * this.#ouverture * 0.55);
      ctx.translate(-cote * 0.16, -CORPS * 0.72);
      const r = rayon + 0.075;
      const x = cote * Math.sin(prise) * r;
      const y = centre - Math.cos(prise) * r;
      ctx.beginPath();
      ctx.moveTo(cote * 0.16, CORPS * 0.72);
      ctx.quadraticCurveTo(cote * (Math.abs(x) + 0.13), Math.min(y - 0.08, CORPS * 0.9), x, y);
      ctx.stroke();
      ctx.fillStyle = ENCRES.vermillon;
      ctx.beginPath();
      ctx.arc(x, y, 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  #dessinerLeCorps(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = ENCRES.papier;
    ctx.beginPath();
    ctx.arc(0, 0, CORPS, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = ENCRES.vermillon;
    ctx.fillRect(-CORPS, -0.02, CORPS * 2, 0.17);
    ctx.fillStyle = ENCRES.cendre;
    ctx.beginPath();
    ctx.arc(0.2, 0.22, CORPS, 0, Math.PI * 2);
    ctx.rect(1, -1, -2, 2);
    ctx.globalAlpha = 0.35;
    ctx.fill('evenodd');
    ctx.restore();
    ctx.fillStyle = ENCRES.nuit;
    ctx.beginPath();
    ctx.arc(-0.1, -0.15, 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ENCRES.nuit;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, CORPS, 0, Math.PI * 2);
    ctx.stroke();
  }
}
