import { TOUS_LES_NIVEAUX, type Niveau } from '../../src/jeu/niveaux.ts';
import type { Expression, PoseAstre } from '../../src/rendu/astres/contrat.ts';
import { dessin } from '../../src/rendu/astres/index.ts';
import { SURFACES, imprimerSurface } from '../../src/rendu/astres/surfaces/index.ts';
import { ENCRES, type Encre } from '../../src/rendu/encres.ts';

/** Banc de dessin chargé dans Chrome : il peint de vrais astres et mesure leurs pixels. */

const COTE = 320;
const CENTRE = COTE / 2;
const RAYON = 70;

const EXPRESSIONS: readonly Expression[] = ['calme', 'joie', 'surprise', 'choc', 'curiosite', 'inquietude', 'panique', 'sommeil'];

const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
ctx.canvas.width = ctx.canvas.height = COTE;

type Pixels = Uint8ClampedArray;

const lire = (): Pixels => ctx.getImageData(0, 0, COTE, COTE).data;

/** Le disque seul, sans ce qui en déborde : bien plus rapide à comparer. */
const lireLeDisque = (): Pixels => ctx.getImageData(CENTRE - RAYON, CENTRE - RAYON, RAYON * 2, RAYON * 2).data;

function poser(niveau: Niveau, x: number, y: number, rayon: number, pose: Partial<PoseAstre>, passe: 'tout' | 'arriere' = 'tout'): void {
  const complete: PoseAstre = { angle: 0, regardX: 0, regardY: 0, visage: dessin.visagePour(niveau, 'calme'), temps: 1, registre: 0, ...pose };
  dessin.dessinerArriere(ctx, niveau, x, y, rayon, complete);
  if (passe === 'tout') dessin.dessinerCorps(ctx, niveau, x, y, rayon, complete);
}

/** Peint un astre seul, au milieu d'une toile vierge. */
function peindre(niveau: Niveau, pose: Partial<PoseAstre> = {}, passe: 'tout' | 'arriere' = 'tout'): Pixels {
  ctx.reset();
  poser(niveau, CENTRE, CENTRE, RAYON, pose, passe);
  return lire();
}

/** Somme des écarts entre deux images, en milliers. */
function ecart(a: Pixels, b: Pixels): number {
  let somme = 0;
  for (let i = 0; i < a.length; i++) somme += Math.abs(a[i]! - b[i]!);
  return somme / 1000;
}

function estDeLEncre(pixels: Pixels, i: number, encre: Encre): boolean {
  const teinte = Number.parseInt(ENCRES[encre].slice(1), 16);
  const [r, v, b] = [teinte >> 16, (teinte >> 8) & 255, teinte & 255];
  return pixels[i + 3]! > 200 && Math.abs(pixels[i]! - r) + Math.abs(pixels[i + 1]! - v) + Math.abs(pixels[i + 2]! - b) < 24;
}

/** Parcourt les pixels ; les coordonnées sont en rayons, depuis le centre de l'astre. */
function parcourir(pixels: Pixels, rayon: number, voir: (i: number, x: number, y: number) => void): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const rang = i / 4;
    voir(i, ((rang % COTE) + 0.5 - CENTRE) / rayon, (Math.floor(rang / COTE) + 0.5 - CENTRE) / rayon);
  }
}

/** Dessine tous les astres dans tous les états et rend ce qui a échoué ou laissé une trace. */
export function toutDessiner(): { erreurs: string[]; vides: string[]; essais: number } {
  const erreurs = new Set<string>();
  const vides = new Set<string>();
  let essais = 0;
  for (const niveau of TOUS_LES_NIVEAUX) {
    for (const expression of EXPRESSIONS) {
      for (const rayon of [0.05, 0.5, 1, 2, 3, 5, 9, 16, 30, 90, 260]) {
        for (const registre of [0, 0.4, 1]) {
          ctx.reset();
          ctx.globalAlpha = 0.5;
          essais++;
          try {
            poser(niveau, CENTRE, CENTRE, rayon, { angle: rayon, regardX: 0.7, regardY: -0.5, visage: dessin.visagePour(niveau, expression), temps: 2.3, registre });
          } catch (erreur) {
            erreurs.add(`niveau ${niveau}, rayon ${rayon} : ${(erreur as Error).message}`);
          }
          if (ctx.globalAlpha !== 0.5 || !ctx.getTransform().isIdentity) erreurs.add(`niveau ${niveau} : contexte non rendu`);
          if (rayon >= 3 && ctx.getImageData(CENTRE, CENTRE, 1, 1).data[3] === 0) vides.add(`niveau ${niveau}, rayon ${rayon}`);
        }
      }
    }
  }
  return { erreurs: [...erreurs], vides: [...vides], essais };
}

/** Pour chaque astre, plus petit écart entre deux de ses huit expressions : nul si deux se confondent. */
export function ecartsEntreExpressions(): number[] {
  return TOUS_LES_NIVEAUX.map((niveau) => {
    const images = EXPRESSIONS.map((expression) => peindre(niveau, { visage: dessin.visagePour(niveau, expression) }));
    return Math.min(...images.flatMap((a, i) => images.slice(i + 1).map((b) => ecart(a, b))));
  });
}

/** Pour chaque astre, part du disque que ses détails de surface couvrent, à une taille donnée. */
export function partsDeDetails(rayon: number): number[] {
  return TOUS_LES_NIVEAUX.map((niveau) => {
    ctx.reset();
    ctx.translate(CENTRE, CENTRE);
    ctx.scale(rayon, rayon);
    imprimerSurface(ctx, niveau, rayon);
    const pixels = lire();
    let [dedans, details] = [0, 0];
    parcourir(pixels, rayon, (i, x, y) => {
      if (Math.hypot(x, y) > 0.85) return;
      dedans++;
      if (!estDeLEncre(pixels, i, SURFACES[niveau].fond)) details++;
    });
    return details / dedans;
  });
}

/** Pour chaque astre, encre posée hors de son disque, rapportée à l'aire du disque. */
export function debords(): number[] {
  return TOUS_LES_NIVEAUX.map((niveau) => {
    const pixels = peindre(niveau);
    let dehors = 0;
    parcourir(pixels, RAYON, (i, x, y) => {
      if (Math.hypot(x, y) > 1.03 && pixels[i + 3]! > 128) dehors++;
    });
    return dehors / (Math.PI * RAYON ** 2);
  });
}

/** Pour chaque astre, plus fort saut d'une image à la suivante quand ses yeux se ferment lentement, rapporté aux voisines. */
export function sautsDePaupieres(): { niveau: Niveau; ouverture: number; saut: number }[] {
  const pas = 0.005;
  return TOUS_LES_NIVEAUX.map((niveau) => {
    const calme = dessin.visagePour(niveau, 'calme');
    const images = Array.from({ length: 1 + 1.2 / pas }, (_, i) => {
      peindre(niveau, { visage: { ...calme, ouverture: 1.2 - i * pas } });
      return lireLeDisque();
    });
    const ecarts = images.slice(1).map((image, i) => ecart(image, images[i]!));
    const sauts = ecarts.map((e, i) => ({ niveau, ouverture: 1.2 - (i + 1) * pas, saut: e / Math.max(1, ecarts[i - 1] ?? 0, ecarts[i + 1] ?? 0) }));
    return sauts.reduce((a, b) => (b.saut > a.saut ? b : a));
  });
}

/** Pixels d'une encre sur un astre, à la fin de sa naissance : `registre` tend vers zéro. */
export function pixelsDEncre(niveau: Niveau, encre: Encre, registre: number): number {
  const pixels = peindre(niveau, { registre });
  let nombre = 0;
  for (let i = 0; i < pixels.length; i += 4) if (estDeLEncre(pixels, i, encre)) nombre++;
  return nombre;
}

/** Part de la moitié avant d'un anneau que le corps recouvre pendant la naissance. */
export function avantRecouvert(niveau: Niveau, inclinaison: number, registre: number): number {
  const seul = peindre(niveau, { registre }, 'arriere');
  const tout = peindre(niveau, { registre });
  let [avant, recouvert] = [0, 0];
  parcourir(seul, RAYON, (i, x, y) => {
    const devant = y * Math.cos(inclinaison) - x * Math.sin(inclinaison);
    if (seul[i + 3]! < 250 || devant < 0.3) return;
    avant++;
    const difference = Math.abs(seul[i]! - tout[i]!) + Math.abs(seul[i + 1]! - tout[i + 1]!) + Math.abs(seul[i + 2]! - tout[i + 2]!);
    if (difference > 60) recouvert++;
  });
  return recouvert / avant;
}
