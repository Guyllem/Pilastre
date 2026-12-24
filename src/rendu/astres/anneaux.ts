import type { Niveau } from '../../jeu/niveaux.ts';
import { ENCRES, type Encre } from '../encres.ts';
import { TOUR } from './geometrie.ts';
import { BORD } from './lumiere.ts';
import { ecartPlaque, type Plaque } from './presse.ts';
import { BASCULE } from './surfaces/uranus.ts';

interface Bande {
  /** Bords intérieur et extérieur, en rayons de l'astre. */
  readonly de: number;
  readonly a: number;
  readonly encre: Encre;
}

interface Anneau {
  /** Inclinaison du grand axe, en radians ; la moitié avant est celle des ordonnées positives. */
  readonly inclinaison: number;
  /** Petit axe rapporté au grand. */
  readonly aplatissement: number;
  readonly bandes: readonly Bande[];
  /** Ombre que la partie avant jette sur le corps. */
  readonly ombre: { readonly encre: Encre; readonly opacite: number };
}

const ANNEAUX: Partial<Record<Niveau, Anneau>> = {
  /** Uranus : un double cerceau fin, presque debout. */
  8: {
    inclinaison: BASCULE,
    aplatissement: 0.52,
    bandes: [
      { de: 1.3, a: 1.33, encre: 'ciel' },
      { de: 1.385, a: 1.47, encre: 'papier' },
    ],
    ombre: { encre: 'bleu', opacite: 0.5 },
  },
  /** Saturne : une collerette, portée sous le menton. */
  9: {
    inclinaison: -0.24,
    aplatissement: 0.39,
    bandes: [
      { de: 1.32, a: 1.48, encre: 'orange' },
      { de: 1.56, a: 1.82, encre: 'paille' },
    ],
    ombre: { encre: 'brun', opacite: 0.6 },
  },
};

/** Largeur minimale d'une bande, en épaisseurs de trait : un anneau minuscule doit rester lisible. */
const BANDE_MIN = 1.35;

const COULEURS = ['bleu', 'vermillon', 'jaune'] as const;

/** Sous cette largeur, en épaisseurs de trait, une bande secondaire disparaît : elle boucherait l'anneau. */
const BANDE_PERDUE = 0.6;

export function aUnAnneau(niveau: Niveau): boolean {
  return ANNEAUX[niveau] !== undefined;
}

/** L'anneau entier, à dessiner derrière tous les corps. */
export function dessinerAnneau(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  angle: number,
  trait: number,
  registre: number,
): void {
  const anneau = ANNEAUX[niveau];
  if (anneau) imprimerAnneau(ctx, anneau, angle, trait, registre, false);
}

/**
 * La moitié avant, rognée au corps : un disque, ou ceux de ses quatre plaques tant que les encres ne
 * sont pas calées. Elle partage la géométrie de l'anneau entier, qu'elle prolonge donc exactement.
 */
export function dessinerAnneauAvant(
  ctx: CanvasRenderingContext2D,
  niveau: Niveau,
  angle: number,
  trait: number,
  registre: number,
): void {
  const anneau = ANNEAUX[niveau];
  if (!anneau) return;
  jeterOmbre(ctx, anneau, angle, trait, 1 - registre);
  ctx.save();
  ctx.beginPath();
  for (const plaque of [...COULEURS, 'trait'] as const) {
    const [x, y] = ecartPlaque(plaque, registre);
    ctx.moveTo(x + 1, y);
    ctx.arc(x, y, 1, 0, TOUR);
  }
  ctx.clip();
  imprimerAnneau(ctx, anneau, angle, trait, registre, true);
  ctx.restore();
}

/** Mal calé, l'anneau passe d'abord une fois dans chaque encre. */
function imprimerAnneau(
  ctx: CanvasRenderingContext2D,
  anneau: Anneau,
  angle: number,
  trait: number,
  registre: number,
  avant: boolean,
): void {
  const { bandes } = anneau;
  const debut = bandes[0]!.de;
  const fin = bandes.at(-1)!.a;
  const cerne = trait * 1.25;
  const poser = (plaque: Plaque, encre: Encre, de: number, a: number): void => {
    const [dx, dy] = ecartPlaque(plaque, registre);
    remplirBande(ctx, anneau, angle, dx, dy, encre, de, a, avant);
  };
  if (registre > 0) for (const plaque of COULEURS) poser(plaque, plaque, debut, fin);
  poser('trait', 'nuit', debut - cerne, fin + cerne);
  const principale = Math.max(...bandes.map(({ de, a }) => a - de));
  for (const { de, a, encre } of bandes) {
    if (a - de < principale && a - de < trait * BANDE_PERDUE) continue;
    const manque = Math.max(0, trait * BANDE_MIN - (a - de)) / 2;
    poser('trait', encre, de - manque, a + manque);
  }
}

/** Ombre de l'anneau sur le corps, décalée à l'opposé de la lumière quel que soit l'angle. */
function jeterOmbre(
  ctx: CanvasRenderingContext2D,
  anneau: Anneau,
  angle: number,
  trait: number,
  force: number,
): void {
  const { bandes, ombre } = anneau;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, BORD - trait, 0, TOUR);
  ctx.clip();
  ctx.globalAlpha = ombre.opacite * force;
  remplirBande(ctx, anneau, angle, 0.045, 0.06, ombre.encre, bandes[0]!.de, bandes.at(-1)!.a, true);
  ctx.restore();
}

function remplirBande(
  ctx: CanvasRenderingContext2D,
  { inclinaison, aplatissement }: Anneau,
  angle: number,
  x: number,
  y: number,
  encre: Encre,
  de: number,
  a: number,
  avant: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + inclinaison);
  ctx.scale(1, aplatissement);
  ctx.beginPath();
  if (avant) {
    ctx.arc(0, 0, a, 0, Math.PI);
    ctx.arc(0, 0, de, Math.PI, 0, true);
  } else {
    ctx.arc(0, 0, a, 0, TOUR);
    ctx.moveTo(de, 0);
    ctx.arc(0, 0, de, 0, TOUR, true);
  }
  ctx.closePath();
  ctx.fillStyle = ENCRES[encre];
  ctx.fill();
  ctx.restore();
}
