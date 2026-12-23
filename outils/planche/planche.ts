import { Circle, Edge, Vec2, World } from 'planck';
import { TOUS_LES_NIVEAUX, fiche, type Niveau } from '../../src/jeu/niveaux.ts';
import type { DessinAstres, Expression, PoseAstre } from '../../src/rendu/astres/contrat.ts';
import { ENCRES } from '../../src/rendu/encres.ts';

/** Planche de contrôle du dessin des astres : `?module=/chemin.ts&vue=planche|expressions|pile|naissance|rotation`. */

const EXPRESSIONS: readonly Expression[] = [
  'calme',
  'joie',
  'surprise',
  'choc',
  'curiosite',
  'inquietude',
  'panique',
  'sommeil',
];

interface AstrePose {
  niveau: Niveau;
  x: number;
  y: number;
  rayon: number;
  pose: PoseAstre;
}

const params = new URLSearchParams(location.search);
const { dessin } = (await import(/* @vite-ignore */ moduleDuProjet())) as { dessin: DessinAstres };
const canvas = document.querySelector<HTMLCanvasElement>('#planche')!;
const ctx = canvas.getContext('2d')!;

/** Module demandé dans l'adresse, accepté seulement s'il fait partie des sources du projet. */
function moduleDuProjet(): string {
  const url = new URL(params.get('module') ?? '', location.origin);
  if (url.origin !== location.origin || !/^\/(src|prototypes)\/[\w/-]+\.ts$/.test(url.pathname)) {
    throw new Error(`Module refusé : ${url.pathname}`);
  }
  return url.pathname;
}

function toile(largeur: number, hauteur: number): void {
  const dpr = window.devicePixelRatio;
  canvas.width = largeur * dpr;
  canvas.height = hauteur * dpr;
  canvas.style.width = `${largeur}px`;
  canvas.style.height = `${hauteur}px`;
  ctx.scale(dpr, dpr);
}

function pose(niveau: Niveau, expression: Expression, plus: Partial<PoseAstre> = {}): PoseAstre {
  return {
    angle: 0,
    regardX: 0,
    regardY: 0,
    visage: dessin.visagePour(niveau, expression),
    temps: 1.3,
    registre: 0,
    ...plus,
  };
}

function dessinerTous(astres: readonly AstrePose[]): void {
  for (const a of astres) dessin.dessinerArriere(ctx, a.niveau, a.x, a.y, a.rayon, a.pose);
  for (const a of astres) dessin.dessinerCorps(ctx, a.niveau, a.x, a.y, a.rayon, a.pose);
}

function legende(texte: string, x: number, y: number, taille = 14): void {
  ctx.fillStyle = ENCRES.cendre;
  ctx.font = `${taille}px Consolas`;
  ctx.textAlign = 'center';
  ctx.fillText(texte, x, y);
}

function rangee(rayons: readonly number[], niveaux: readonly Niveau[], y: number, marge: number): AstrePose[] {
  let x = marge;
  return niveaux.map((niveau, i) => {
    const rayon = rayons[i]!;
    x += rayon;
    const astre = { niveau, x, y, rayon, pose: pose(niveau, 'calme') };
    x += rayon + marge;
    return astre;
  });
}

function vuePlanche(): void {
  toile(1500, 1060);
  const haut = rangee([58, 64, 70, 78, 86, 94], [1, 2, 3, 4, 5, 6], 130, 82);
  const milieu = rangee([98, 102, 96, 112, 112], [7, 8, 9, 10, 11], 420, 84);
  const jeu = rangee(TOUS_LES_NIVEAUX.map((n) => fiche(n).rayon * 36), TOUS_LES_NIVEAUX, 720, 30);
  const petits = rangee(TOUS_LES_NIVEAUX.map(() => 20), TOUS_LES_NIVEAUX, 900, 60);
  const minuscules = rangee(TOUS_LES_NIVEAUX.map(() => 12), TOUS_LES_NIVEAUX, 990, 76);
  dessinerTous([...haut, ...milieu, ...jeu, ...petits, ...minuscules]);
  for (const a of [...haut, ...milieu]) legende(fiche(a.niveau).nom, a.x, a.y + a.rayon + 32, 15);
}

function vueExpressions(): void {
  const pas = 126;
  toile(110 + pas * 11, 40 + pas * EXPRESSIONS.length);
  const astres = EXPRESSIONS.flatMap((expression, ligne) =>
    TOUS_LES_NIVEAUX.map((niveau, colonne) => ({
      niveau,
      x: 160 + colonne * pas,
      y: 80 + ligne * pas,
      rayon: 46,
      pose: pose(niveau, expression, expression === 'curiosite' ? { regardX: 0.8, regardY: -0.8 } : {}),
    })),
  );
  dessinerTous(astres);
  EXPRESSIONS.forEach((expression, ligne) => legende(expression, 46, 84 + ligne * pas, 12));
}

function vuePile(): void {
  const echelle = 58;
  const monde = new World({ gravity: { x: 0, y: 38 } });
  const parois = monde.createBody();
  for (const [a, b] of [
    [new Vec2(0, 12), new Vec2(10, 12)],
    [new Vec2(0, -20), new Vec2(0, 12)],
    [new Vec2(10, -20), new Vec2(10, 12)],
  ] as const) {
    parois.createFixture({ shape: new Edge(a, b), friction: 0.3 });
  }
  const suite: Niveau[] = [11, 10, 8, 7, 9, 6, 5, 4, 3, 2, 1, 5, 3, 2, 4, 1, 3, 2, 1, 1, 2];
  const corps = suite.map((niveau, i) => {
    const body = monde.createBody({
      type: 'dynamic',
      position: { x: 1.8 + ((i * 3.7) % 6.6), y: 8 - i * 1.5 },
      angle: i * 1.9,
    });
    body.createFixture({ shape: new Circle(fiche(niveau).rayon), density: 1, friction: 0.4, restitution: 0.1 });
    return { niveau, body };
  });
  for (let i = 0; i < 1500; i++) monde.step(1 / 120, 10, 8);

  toile(760, 1000);
  const ox = 90;
  const oy = 230;
  ctx.fillStyle = ENCRES.nuitProfonde;
  ctx.fillRect(ox, oy, 10 * echelle, 12 * echelle);
  ctx.strokeStyle = ENCRES.papier;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ox - 3, oy);
  ctx.lineTo(ox - 3, oy + 12 * echelle + 3);
  ctx.lineTo(ox + 10 * echelle + 3, oy + 12 * echelle + 3);
  ctx.lineTo(ox + 10 * echelle + 3, oy);
  ctx.stroke();
  const redresse = params.get('droit') !== null;
  dessinerTous(
    corps.map(({ niveau, body }, i) => ({
      niveau,
      x: ox + body.getPosition().x * echelle,
      y: oy + body.getPosition().y * echelle,
      rayon: fiche(niveau).rayon * echelle,
      pose: pose(niveau, 'calme', { angle: redresse ? Math.sin(i * 2.4) * 0.2 : body.getAngle() }),
    })),
  );
}

function vueNaissance(): void {
  const niveaux: readonly Niveau[] = [3, 6, 8, 9, 10, 11];
  const etapes = [1, 0.75, 0.5, 0.25, 0];
  toile(1100, 1120);
  dessinerTous(
    niveaux.flatMap((niveau, ligne) =>
      etapes.map((registre, colonne) => ({
        niveau,
        x: 120 + colonne * 212,
        y: 100 + ligne * 184,
        rayon: 62,
        pose: pose(niveau, 'joie', { registre }),
      })),
    ),
  );
}

function vueRotation(): void {
  const pas = 126;
  const angles = [0, 1, 2, 3, 4, 5];
  toile(40 + pas * 11, 40 + pas * angles.length);
  dessinerTous(
    angles.flatMap((angle, ligne) =>
      TOUS_LES_NIVEAUX.map((niveau, colonne) => ({
        niveau,
        x: 84 + colonne * pas,
        y: 80 + ligne * pas,
        rayon: 46,
        pose: pose(niveau, 'calme', { angle: angle * 1.05 }),
      })),
    ),
  );
}

const VUES: Record<string, () => void> = {
  planche: vuePlanche,
  expressions: vueExpressions,
  pile: vuePile,
  naissance: vueNaissance,
  rotation: vueRotation,
};

VUES[params.get('vue') ?? 'planche']!();
document.documentElement.dataset.pret = 'oui';
