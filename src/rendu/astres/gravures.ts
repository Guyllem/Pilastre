/**
 * Gravures : ce qui ne bouge pas dans un astre est imprimé une fois, puis simplement reposé à
 * chaque image. La réserve est bornée ; les gravures les moins demandées partent en premier.
 */

/** Demi-côté d'une gravure, en rayons : le disque et un peu de marge pour l'anticrénelage. */
const DEMI_COTE = 1.04;

/** Pose une gravure centrée en (x, y), pour un disque du rayon donné. */
export function poserGravure(
  ctx: CanvasRenderingContext2D,
  toile: HTMLCanvasElement,
  x = 0,
  y = 0,
  rayon = 1,
): void {
  const demi = rayon * DEMI_COTE;
  ctx.drawImage(toile, x - demi, y - demi, demi * 2, demi * 2);
}

type Imprimeur = (ctx: CanvasRenderingContext2D) => void;

interface Gravure {
  readonly toile: HTMLCanvasElement;
  readonly rayon: number;
  /** Numéro de la dernière demande : la plus petite valeur est la plus ancienne. */
  usage: number;
}

/** Budget total de la réserve, en pixels. */
const PIXELS_MAX = 24_000_000;

/** Écart de taille en deçà duquel une gravure voisine fait l'affaire le temps d'une animation. */
const TOLERANCE = 0.15;

const reserve = new Map<string, Gravure[]>();
const derniereDemande = new Map<string, number>();
let pixels = 0;
let horloge = 0;

/**
 * Donne la gravure d'une couche pour un rayon en pixels d'écran. Une taille qui change à chaque
 * image (rebond, naissance) se contente d'une gravure voisine ; dès qu'elle se stabilise, la gravure
 * exacte est imprimée.
 */
export function gravure(couche: string, rayon: number, imprimer: Imprimeur): HTMLCanvasElement {
  const connues = reserve.get(couche) ?? [];
  const exacte = connues.find((g) => Math.abs(g.rayon - rayon) < 0.05);
  const stable = Math.abs((derniereDemande.get(couche) ?? 0) - rayon) < 0.05;
  if (!exacte) derniereDemande.set(couche, rayon);
  const voisine = stable ? undefined : connues.find((g) => Math.abs(g.rayon / rayon - 1) < TOLERANCE);
  const choisie = exacte ?? voisine ?? graver(couche, rayon, imprimer);
  choisie.usage = ++horloge;
  return choisie.toile;
}

function graver(couche: string, rayon: number, imprimer: Imprimeur): Gravure {
  const toile = document.createElement('canvas');
  const cote = Math.ceil(rayon * surechantillonnage(rayon) * DEMI_COTE * 2);
  toile.width = cote;
  toile.height = cote;
  const ctx = toile.getContext('2d')!;
  const echelle = cote / 2 / DEMI_COTE;
  ctx.translate(cote / 2, cote / 2);
  ctx.scale(echelle, echelle);
  imprimer(ctx);

  const nouvelle: Gravure = { toile, rayon, usage: horloge };
  toile.addEventListener('contextlost', () => oublier(couche, nouvelle));
  reserve.set(couche, [...(reserve.get(couche) ?? []), nouvelle]);
  pixels += cote ** 2;
  while (pixels > PIXELS_MAX && oublierLaPlusAncienne(nouvelle));
  return nouvelle;
}

/** Les petites gravures sont imprimées plus fines que l'écran, pour rester nettes en tournant. */
function surechantillonnage(rayon: number): number {
  if (rayon < 90) return 2;
  return rayon < 200 ? 1.5 : 1;
}

/** Rend faux quand il ne reste rien à oublier, hormis la gravure qui vient d'être faite. */
function oublierLaPlusAncienne(neuve: Gravure): boolean {
  let ancienne: { couche: string; gravure: Gravure } | undefined;
  for (const [couche, gravures] of reserve) {
    for (const g of gravures) {
      if (g !== neuve && (!ancienne || g.usage < ancienne.gravure.usage)) ancienne = { couche, gravure: g };
    }
  }
  if (!ancienne) return false;
  oublier(ancienne.couche, ancienne.gravure);
  return true;
}

/** Retire une gravure de la réserve : faute de place, ou parce que le processeur graphique a perdu son contenu. */
function oublier(couche: string, perdue: Gravure): void {
  const gravures = reserve.get(couche) ?? [];
  if (!gravures.includes(perdue)) return;
  reserve.set(couche, gravures.filter((g) => g !== perdue));
  pixels -= perdue.toile.width ** 2;
}
