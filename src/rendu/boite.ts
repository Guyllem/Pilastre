import { HAUTEUR, LARGEUR } from '../jeu/constantes.ts';
import { borner } from './courbes.ts';
import { ENCRES } from './encres.ts';

const PAROI = 0.26;
const SOCLE = 0.56;
const GRATTOIR = 0.3;

/** Filet qui souligne le grattoir, exactement à la hauteur de la limite. */
const FILET = 0.07;

const PAS_DE_TRAME = 0.15;

/** Ce qui ne bouge pas dans la boîte, imprimé pour une taille d'affichage. */
interface Fond {
  readonly toile: HTMLCanvasElement;
  /** Pixels par unité du monde. */
  readonly echelle: number;
  /** Place de l'origine du monde dans l'image, en pixels entiers. */
  readonly x: number;
  readonly y: number;
}

/**
 * La boîte d'allumettes qui sert de conteneur, vue de face et ouverte sur le haut.
 *
 * Son grattoir marque la limite : il s'échauffe quand la pile approche, puis brûle des deux bords
 * vers le centre. Quand les deux flammes se rejoignent, la partie est perdue.
 */
export class Boite {
  #fond: Fond | null = null;

  /** Dessine dans le repère du monde. Le fond est posé pixel pour pixel : étiré, son texte serait flou. */
  dessiner(ctx: CanvasRenderingContext2D, chaleur: number, danger: number, temps: number): void {
    const { a: echelle, e, f } = ctx.getTransform();
    const fond = this.#fond?.echelle === echelle ? this.#fond : this.#imprimer(echelle);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, e, f);
    ctx.drawImage(fond.toile, -fond.x, -fond.y);
    ctx.restore();
    this.#dessinerLeGrattoir(ctx, chaleur, danger, temps);
  }

  #imprimer(echelle: number): Fond {
    const fond = imprimerLeFond(echelle);
    this.#fond = fond;
    fond.toile.addEventListener('contextlost', () => {
      if (this.#fond === fond) this.#fond = null;
    });
    return fond;
  }

  #dessinerLeGrattoir(ctx: CanvasRenderingContext2D, chaleur: number, danger: number, temps: number): void {
    if (chaleur <= 0.01) return;
    const pouls = danger > 0 ? 0.82 + 0.18 * Math.sin(temps * (9 + danger * 10)) : 1;
    ctx.save();
    ctx.globalAlpha = borner(chaleur, 0, 1) * pouls;
    ctx.fillStyle = ENCRES.vermillon;
    ctx.fillRect(0, -GRATTOIR, LARGEUR, GRATTOIR);
    ctx.globalAlpha = 1;
    if (danger > 0) {
      const brule = (LARGEUR / 2) * danger;
      ctx.fillStyle = ENCRES.jaune;
      ctx.fillRect(0, -GRATTOIR, brule, GRATTOIR);
      ctx.fillRect(LARGEUR - brule, -GRATTOIR, brule, GRATTOIR);
      flamme(ctx, brule, temps, 1);
      flamme(ctx, LARGEUR - brule, temps + 7, -1);
    }
    ctx.restore();
  }
}

/** Petite flamme plate, au bout de la partie déjà brûlée. */
function flamme(ctx: CanvasRenderingContext2D, x: number, temps: number, sens: number): void {
  const vacille = Math.sin(temps * 23) * 0.06;
  for (const [taille, encre] of [
    [1, ENCRES.vermillon],
    [0.62, ENCRES.jaune],
    [0.3, ENCRES.papier],
  ] as const) {
    const h = 0.95 * taille;
    const l = 0.3 * taille;
    ctx.fillStyle = encre;
    ctx.beginPath();
    ctx.moveTo(x - l, -0.12);
    ctx.quadraticCurveTo(x - l * 1.1, -h * 0.5, x + (vacille - 0.1 * sens) * taille, -h - 0.12);
    ctx.quadraticCurveTo(x + l * 1.2, -h * 0.45, x + l, -0.12);
    ctx.quadraticCurveTo(x, 0.06, x - l, -0.12);
    ctx.fill();
  }
}

/** Tout ce qui ne bouge pas, imprimé une fois par taille d'affichage. */
function imprimerLeFond(echelle: number): Fond {
  const toile = document.createElement('canvas');
  const x = Math.ceil(PAROI * echelle);
  const y = Math.ceil(GRATTOIR * echelle);
  toile.width = x + Math.ceil((LARGEUR + PAROI) * echelle);
  toile.height = y + Math.ceil((HAUTEUR + SOCLE) * echelle);
  const ctx = toile.getContext('2d')!;
  ctx.setTransform(echelle, 0, 0, echelle, x, y);

  ctx.fillStyle = ENCRES.nuitProfonde;
  ctx.fillRect(0, -GRATTOIR, LARGEUR, HAUTEUR + GRATTOIR);
  tramer(ctx, 0, HAUTEUR - 3.4, LARGEUR, HAUTEUR, ENCRES.nuit, (y) => ((y - HAUTEUR + 3.4) / 3.4) * 0.075);

  ctx.fillStyle = ENCRES.brun;
  ctx.fillRect(0, -GRATTOIR, LARGEUR, GRATTOIR);
  tramer(ctx, 0, -GRATTOIR, LARGEUR, 0, ENCRES.nuitProfonde, () => 0.04);
  ctx.fillStyle = ENCRES.vermillon;
  ctx.fillRect(0, -FILET, LARGEUR, FILET);

  ctx.fillStyle = ENCRES.papier;
  ctx.fillRect(-PAROI, -GRATTOIR, PAROI, HAUTEUR + SOCLE + GRATTOIR);
  ctx.fillRect(LARGEUR, -GRATTOIR, PAROI, HAUTEUR + SOCLE + GRATTOIR);
  ctx.fillRect(-PAROI, HAUTEUR, LARGEUR + 2 * PAROI, SOCLE);

  ctx.fillStyle = ENCRES.vermillon;
  ctx.fillRect(-PAROI * 0.62, -GRATTOIR, 0.06, HAUTEUR + GRATTOIR + SOCLE * 0.2);
  ctx.fillRect(LARGEUR + PAROI * 0.38, -GRATTOIR, 0.06, HAUTEUR + GRATTOIR + SOCLE * 0.2);

  ctx.fillStyle = ENCRES.nuit;
  ctx.font = '0.27px "Kiwi Maru"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Tenir hors de portée des trous noirs', LARGEUR / 2, HAUTEUR + SOCLE * 0.54);
  return { toile, echelle, x, y };
}

/** Remplit un rectangle d'une trame de points dont le rayon dépend de la hauteur. */
function tramer(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  encre: string,
  rayon: (y: number) => number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0, y1 - y0);
  ctx.clip();
  ctx.fillStyle = encre;
  ctx.beginPath();
  let decale = false;
  for (let y = y0; y <= y1 + PAS_DE_TRAME; y += PAS_DE_TRAME * 0.87) {
    decale = !decale;
    const r = rayon(y);
    if (r < 0.008) continue;
    for (let x = x0 + (decale ? PAS_DE_TRAME / 2 : 0); x <= x1 + PAS_DE_TRAME; x += PAS_DE_TRAME) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}
