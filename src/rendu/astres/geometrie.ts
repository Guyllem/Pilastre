/** Outils de tracé : formes découpées aux ciseaux, courbes souples et traits de pinceau. */

export type Point = readonly [x: number, y: number];

export const TOUR = Math.PI * 2;

export function melanger(a: number, b: number, part: number): number {
  return a + (b - a) * part;
}

export function borner(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur));
}

export function tourner([x, y]: Point, angle: number): Point {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [x * c - y * s, x * s + y * c];
}

/** Suite pseudo-aléatoire reproductible : un astre est toujours gravé de la même main. */
export function hasard(graine: number): () => number {
  let etat = graine >>> 0;
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = Math.imul(etat ^ (etat >>> 15), 1 | etat);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Courbe fermée et souple qui passe par tous les points. */
export function tracerBoucle(chemin: CanvasPath, points: readonly Point[]): void {
  const n = points.length;
  const point = (i: number): Point => points[(i + n) % n]!;
  chemin.moveTo(point(0)[0], point(0)[1]);
  for (let i = 0; i < n; i++) {
    const [avant, depart, arrivee, apres] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    chemin.bezierCurveTo(
      depart[0] + (arrivee[0] - avant[0]) / 6,
      depart[1] + (arrivee[1] - avant[1]) / 6,
      arrivee[0] - (apres[0] - depart[0]) / 6,
      arrivee[1] - (apres[1] - depart[1]) / 6,
      arrivee[0],
      arrivee[1],
    );
  }
  chemin.closePath();
}

/** Polygone aux angles à peine émoussés, comme une forme découpée aux ciseaux. */
export function tracerDecoupe(chemin: CanvasPath, points: readonly Point[], arrondi = 0.025): void {
  const n = points.length;
  points.forEach((sommet, i) => {
    const entree = vers(sommet, points[(i + n - 1) % n]!, arrondi);
    const sortie = vers(sommet, points[(i + 1) % n]!, arrondi);
    if (i === 0) chemin.moveTo(entree[0], entree[1]);
    else chemin.lineTo(entree[0], entree[1]);
    chemin.quadraticCurveTo(sommet[0], sommet[1], sortie[0], sortie[1]);
  });
  chemin.closePath();
}

/** Rond fait à la main, un peu cabossé. */
export function tracerRond(
  chemin: CanvasPath,
  x: number,
  y: number,
  rx: number,
  ry = rx,
  graine = 1,
  cabosse = 0.05,
): void {
  const tirage = hasard(graine);
  const cotes = 9;
  const depart = tirage() * TOUR;
  tracerBoucle(
    chemin,
    Array.from({ length: cotes }, (_, i): Point => {
      const angle = depart + (i / cotes) * TOUR;
      const ecart = 1 + (tirage() - 0.5) * 2 * cabosse;
      return [x + Math.cos(angle) * rx * ecart, y + Math.sin(angle) * ry * ecart];
    }),
  );
}

/** Coup de pinceau d'épaisseur variable le long d'une courbe souple ; `profil` va de 0 à 1. */
export function tracerRuban(
  chemin: CanvasPath,
  points: readonly Point[],
  largeur: number,
  profil: (avancee: number) => number = fuseau,
): void {
  const axe = assouplir(points);
  const fin = axe.length - 1;
  const bord = (cote: number): Point[] =>
    axe.map((point, i) => {
      const [ax, ay] = axe[Math.max(0, i - 1)]!;
      const [bx, by] = axe[Math.min(fin, i + 1)]!;
      const norme = Math.hypot(bx - ax, by - ay) || 1;
      const ecart = (cote * largeur * profil(i / fin)) / 2;
      return [point[0] - ((by - ay) / norme) * ecart, point[1] + ((bx - ax) / norme) * ecart];
    });
  [...bord(1), ...bord(-1).reverse()].forEach(([x, y], i) => {
    if (i === 0) chemin.moveTo(x, y);
    else chemin.lineTo(x, y);
  });
  chemin.closePath();
}

/** Profil d'un trait posé puis relevé : fin aux deux bouts, plein au milieu. */
function fuseau(avancee: number): number {
  return Math.sin(Math.PI * borner(avancee, 0, 1)) ** 0.6;
}

/** Échantillonne une courbe souple passant par les points donnés. */
function assouplir(points: readonly Point[], pas = 12): Point[] {
  const point = (i: number): Point => points[borner(i, 0, points.length - 1)]!;
  const suite: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
    for (let k = 0; k < pas; k++) {
      const t = k / pas;
      suite.push([passage(a[0], b[0], c[0], d[0], t), passage(a[1], b[1], c[1], d[1], t)]);
    }
  }
  suite.push(point(points.length - 1));
  return suite;
}

/** Interpolation de Catmull-Rom entre b et c. */
function passage(a: number, b: number, c: number, d: number, t: number): number {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** Point situé à la distance donnée d'un sommet, en direction d'un autre (sans dépasser le milieu). */
function vers(depuis: Point, cible: Point, distance: number): Point {
  const longueur = Math.hypot(cible[0] - depuis[0], cible[1] - depuis[1]) || 1;
  const part = Math.min(0.5, distance / longueur);
  return [melanger(depuis[0], cible[0], part), melanger(depuis[1], cible[1], part)];
}
