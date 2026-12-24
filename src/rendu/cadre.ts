import { HAUTEUR, LARGEUR } from '../jeu/constantes.ts';

export interface Zone {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

/** Ce qui entoure le conteneur à l'écran, en unités du monde : bords, socle et place du satellite. */
const BORD = 0.6;
const AU_DESSUS = 4.35;
const AU_DESSOUS = 0.8;

/** Correspondance entre le monde du jeu et les pixels de l'écran. */
export class Cadre {
  /** Pixels par unité du monde. */
  readonly echelle: number;
  /** Position à l'écran du point (0, 0) : l'extrémité gauche de la ligne limite. */
  readonly ox: number;
  readonly oy: number;

  /** Place le conteneur, centré, aussi grand que la zone le permet. */
  constructor(zone: Zone) {
    const largeurMonde = LARGEUR + 2 * BORD;
    const hauteurMonde = HAUTEUR + AU_DESSUS + AU_DESSOUS;
    this.echelle = Math.max(1, Math.min(zone.largeur / largeurMonde, zone.hauteur / hauteurMonde));
    this.ox = zone.x + (zone.largeur - LARGEUR * this.echelle) / 2;
    this.oy = zone.y + (zone.hauteur - hauteurMonde * this.echelle) / 2 + AU_DESSUS * this.echelle;
  }

  /** Proportions (largeur sur hauteur) de la région du monde affichée. */
  static readonly PROPORTIONS = (LARGEUR + 2 * BORD) / (HAUTEUR + AU_DESSUS + AU_DESSOUS);

  versEcran(x: number, y: number): { x: number; y: number } {
    return { x: this.ox + x * this.echelle, y: this.oy + y * this.echelle };
  }

  versMonde(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.ox) / this.echelle, y: (y - this.oy) / this.echelle };
  }
}
