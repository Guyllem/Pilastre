import { DELAI_DEFLAGRATION, HAUTEUR, LARGEUR } from '../jeu/constantes.ts';
import type { Niveau } from '../jeu/niveaux.ts';
import { accelerer, borner, depasser, freiner, melanger, portion } from './courbes.ts';
import { ENCRES, SURIMPRESSIONS, type Couleur, type Encre } from './encres.ts';
import { tracerTrame } from './trames.ts';

/** Animation passagère, dessinée dans le repère du monde. */
export interface Effet {
  readonly duree: number;
  /** Vrai s'il annonce quelque chose que la partie prépare : il s'arrête avec elle pendant une visée. */
  readonly suitLaPartie?: boolean;
  /** `t` va de 0 à 1 sur la durée de l'effet. */
  dessiner(ctx: CanvasRenderingContext2D, t: number): void;
}

/** Fait vivre les effets en cours et oublie ceux qui sont terminés. */
export class Effets {
  #enCours: { effet: Effet; age: number }[] = [];

  ajouter(effet: Effet): void {
    this.#enCours.push({ effet, age: 0 });
  }

  vider(): void {
    this.#enCours = [];
  }

  /** `dtDuJeu` est le temps écoulé pour la partie : nul quand elle est figée. */
  avancer(dt: number, dtDuJeu: number): void {
    for (const e of this.#enCours) e.age += e.effet.suitLaPartie ? dtDuJeu : dt;
    this.#enCours = this.#enCours.filter((e) => e.age < e.effet.duree);
  }

  dessiner(ctx: CanvasRenderingContext2D): void {
    for (const { effet, age } of this.#enCours) {
      ctx.save();
      effet.dessiner(ctx, borner(age / effet.duree, 0, 1));
      ctx.restore();
    }
  }
}

/** Encres dominantes de chaque astre, pour ses gouttes et ses anneaux de trame. */
export const ENCRES_DES_ASTRES: Record<Niveau, readonly Encre[]> = {
  1: ['rose', 'papier'],
  2: ['papier', 'cendre'],
  3: ['cendre', 'papier'],
  4: ['vermillon', 'papier'],
  5: ['paille', 'orange'],
  6: ['ciel', 'vert', 'papier'],
  7: ['bleu', 'ciel'],
  8: ['opaline', 'papier'],
  9: ['jaune', 'paille', 'orange'],
  10: ['orange', 'papier', 'brun'],
  11: ['jaune', 'orange', 'vermillon', 'papier'],
};

/** Couronne de points de trame, d'une même grosseur, autour d'un centre. */
function couronner(chemin: CanvasPath, x: number, y: number, rayon: number, point: number, ecart: number, tour = 0): void {
  const nombre = Math.round((2 * Math.PI * rayon) / ecart);
  for (let i = 0; i < nombre; i++) {
    const a = ((i + tour) / nombre) * Math.PI * 2;
    chemin.moveTo(x + Math.cos(a) * rayon + point, y + Math.sin(a) * rayon);
    chemin.arc(x + Math.cos(a) * rayon, y + Math.sin(a) * rayon, point, 0, Math.PI * 2);
  }
}

/** Couronne de points de trame qui s'écarte d'une fusion en s'amenuisant. */
export function anneauDeTrame(x: number, y: number, rayon: number, encre: Encre, ampleur: number): Effet {
  const rangs = 1 + Math.round(ampleur * 2);
  return {
    duree: 0.42 + ampleur * 0.3,
    dessiner(ctx, t) {
      const ecart = freiner(t);
      ctx.fillStyle = ENCRES[encre];
      ctx.beginPath();
      for (let rang = 0; rang < rangs; rang++) {
        const r = rayon * (1.02 + ecart * (0.32 + ampleur * 0.5)) + rang * 0.24;
        const point = (0.1 + ampleur * 0.07) * (1 - t) * (1 - rang * 0.25);
        if (point >= 0.012) couronner(ctx, x, y, r, point, 0.34, (rang % 2) / 2);
      }
      ctx.fill();
    },
  };
}

/** Points gagnés, qui montent au-dessus de la fusion. */
export function pointsGagnes(x: number, y: number, points: number, taille: number): Effet {
  const texte = `+${points.toLocaleString('fr-FR')}`;
  const marge = taille * texte.length * 0.32;
  const xBorne = borner(x, marge, LARGEUR - marge);
  return {
    duree: 1,
    dessiner(ctx, t) {
      const echelle = depasser(portion(t, 0, 0.22)) * (1 - accelerer(portion(t, 0.78, 1)));
      if (echelle <= 0) return;
      ctx.translate(xBorne, y - freiner(t) * 0.75);
      ctx.scale(echelle, echelle);
      ctx.font = `${taille}px Galindo`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = ENCRES.nuitProfonde;
      ctx.lineWidth = taille * 0.26;
      ctx.strokeText(texte, 0, 0);
      ctx.fillStyle = ENCRES.papier;
      ctx.fillText(texte, 0, 0);
    },
  };
}

/** Météorite en chute vers sa cible ; l'impact a lieu à la toute fin. */
export function chuteDeMeteorite(x: number, y: number): Effet {
  const depart = { x: x + 5.2, y: y - 11 };
  return {
    duree: 0.46,
    dessiner(ctx, t) {
      const p = t ** 1.7;
      ctx.translate(melanger(depart.x, x, p), melanger(depart.y, y, p));
      ctx.rotate(Math.atan2(y - depart.y, x - depart.x));
      for (const [longueur, demi, encre] of [
        [3.4, 0.4, ENCRES.vermillon],
        [2.3, 0.3, ENCRES.orange],
        [1.3, 0.2, ENCRES.jaune],
      ] as const) {
        ctx.fillStyle = encre;
        ctx.beginPath();
        ctx.moveTo(0.1, -demi);
        ctx.quadraticCurveTo(-longueur * 0.5, -demi * 0.7, -longueur, 0);
        ctx.quadraticCurveTo(-longueur * 0.5, demi * 0.7, 0.1, demi);
        ctx.fill();
      }
      ctx.rotate(t * 9);
      rocher(ctx, 0.46);
    },
  };
}

/** Caillou cabossé, le même que sur l'icône de la météorite. */
function rocher(ctx: CanvasRenderingContext2D, rayon: number): void {
  const bosses = [1, 0.86, 1.02, 0.9, 1.05, 0.84, 0.98, 0.9];
  ctx.fillStyle = ENCRES.brun;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineWidth = rayon * 0.14;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  bosses.forEach((b, i) => {
    const a = (i / bosses.length) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * rayon * b, Math.sin(a) * rayon * b);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ENCRES.nuit;
  for (const [dx, dy, r] of [
    [-0.3, -0.25, 0.2],
    [0.32, 0.1, 0.15],
    [-0.1, 0.42, 0.12],
  ] as const) {
    ctx.beginPath();
    ctx.arc(dx * rayon, dy * rayon, r * rayon, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Étoile filante qui rejoint sa cible par un grand arc. */
export function volDEtoile(x: number, y: number): Effet {
  const depart = { x: x < LARGEUR / 2 ? LARGEUR + 1.5 : -1.5, y: Math.min(y - 5, -2) };
  const sommet = { x: (depart.x + x) / 2, y: Math.min(depart.y, y) - 2.2 };
  const point = (p: number) => ({
    x: (1 - p) ** 2 * depart.x + 2 * p * (1 - p) * sommet.x + p * p * x,
    y: (1 - p) ** 2 * depart.y + 2 * p * (1 - p) * sommet.y + p * p * y,
  });
  return {
    duree: 0.62,
    dessiner(ctx, t) {
      const p = t ** 1.35;
      ctx.lineCap = 'round';
      for (const [retard, epaisseur, encre] of [
        [0.34, 0.3, ENCRES.orange],
        [0.24, 0.2, ENCRES.jaune],
        [0.13, 0.1, ENCRES.papier],
      ] as const) {
        ctx.strokeStyle = encre;
        ctx.lineWidth = epaisseur;
        ctx.beginPath();
        for (let i = 0; i <= 14; i++) {
          const q = point(Math.max(0, p - retard * (1 - i / 14)));
          ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
      }
      const ici = point(p);
      ctx.translate(ici.x, ici.y);
      ctx.rotate(t * 7);
      etoile(ctx, 0.5);
    },
  };
}

/** Étoile à cinq branches aux pointes arrondies. */
export function etoile(ctx: CanvasRenderingContext2D, rayon: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? rayon : rayon * 0.5;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = ENCRES.jaune;
  ctx.strokeStyle = ENCRES.nuit;
  ctx.lineJoin = 'round';
  ctx.lineWidth = rayon * 0.34;
  ctx.stroke();
  ctx.strokeStyle = ENCRES.jaune;
  ctx.lineWidth = rayon * 0.16;
  ctx.stroke();
  ctx.fill();
}

/** Rides concentriques de l'onde gravitationnelle, à l'intérieur de la boîte. */
export function rides(duree: number): Effet {
  return {
    duree,
    suitLaPartie: true,
    dessiner(ctx, t) {
      ctx.beginPath();
      ctx.rect(0, -0.3, LARGEUR, HAUTEUR + 0.3);
      ctx.clip();
      ctx.lineCap = 'butt';
      for (let i = 0; i < 6; i++) {
        const p = t * 1.7 - i * 0.14;
        if (p <= 0 || p >= 1) continue;
        ctx.strokeStyle = i % 2 === 0 ? ENCRES.bleu : ENCRES.ciel;
        ctx.lineWidth = 0.2 * (1 - p) + 0.03;
        ctx.setLineDash([0.34, 0.2]);
        ctx.beginPath();
        ctx.ellipse(LARGEUR / 2, HAUTEUR * 0.56, p * 11, p * 9.4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
  };
}

/** Direction dans laquelle chaque encre s'échappe quand elle n'est plus calée. */
const FUITES: Readonly<Record<Couleur, number>> = { jaune: -2.6, vermillon: -0.5, bleu: 1.57 };

/**
 * Deux Soleils réunis s'effondrent : le cœur se tasse en aspirant des traits d'encre, et ses trois
 * encres se décalent de plus en plus en tournoyant. L'éclat les remettra d'aplomb.
 */
export function effondrement(x: number, y: number): Effet {
  return {
    duree: DELAI_DEFLAGRATION,
    suitLaPartie: true,
    dessiner(ctx, t) {
      ctx.translate(x, y);
      aspirer(ctx, t);
      const rayon = melanger(2.9, 0.85, accelerer(portion(t, 0, 0.95))) * (1 + Math.sin(t * 90) * 0.05 * t);
      const ecart = 0.12 + 0.5 * freiner(t);
      const centre = (encre: Couleur) => {
        const angle = FUITES[encre] + t * 5;
        return [Math.cos(angle) * ecart, Math.sin(angle) * ecart] as const;
      };
      const disque = (encre: Couleur) => {
        ctx.beginPath();
        ctx.arc(...centre(encre), rayon, 0, Math.PI * 2);
      };
      for (const encre of ['bleu', 'vermillon', 'jaune'] as const) {
        disque(encre);
        couronner(ctx, ...centre(encre), rayon + 0.14, 0.1, 0.27);
        couronner(ctx, ...centre(encre), rayon + 0.36, 0.055, 0.27, 0.5);
        ctx.fillStyle = ENCRES[encre];
        ctx.fill();
      }
      for (const { dessous, dessus, donne } of SURIMPRESSIONS) {
        ctx.save();
        disque(dessous);
        ctx.clip();
        disque(dessus);
        ctx.fillStyle = ENCRES[donne];
        ctx.fill();
        ctx.restore();
      }
      for (const encre of ['jaune', 'vermillon', 'bleu'] as const) {
        disque(encre);
        ctx.clip();
      }
      ctx.fillStyle = ENCRES.papier;
      ctx.fillRect(-4, -4, 8, 8);
    },
  };
}

/** Traits d'encre qui filent vers le cœur de l'effondrement. */
function aspirer(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.strokeStyle = ENCRES.paille;
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const p = portion(t, (i % 3) * 0.12, 0.76 + (i % 3) * 0.12);
    if (p <= 0 || p >= 1) continue;
    const angle = i * 2.4;
    const loin = melanger(7.2, 0.7, accelerer(p));
    const long = 0.5 + 1.5 * p;
    ctx.lineWidth = 0.05 + 0.09 * p;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * loin, Math.sin(angle) * loin);
    ctx.lineTo(Math.cos(angle) * (loin + long), Math.sin(angle) * (loin + long));
    ctx.stroke();
  }
}

/** Une feuille de l'éclat ; sa plaque arrive décalée de `ecart`, en unités du monde. */
interface Feuille {
  readonly encre: Encre;
  readonly debut: number;
  readonly taille: number;
  readonly branches: number;
  readonly ecart: readonly [x: number, y: number];
}

const FEUILLES: readonly Feuille[] = [
  { encre: 'bleu', debut: 0, taille: 9.4, branches: 14, ecart: [0.25, 1.15] },
  { encre: 'vermillon', debut: 0, taille: 9.5, branches: 14, ecart: [0.85, -0.6] },
  { encre: 'orange', debut: 0.05, taille: 7.6, branches: 12, ecart: [-0.3, -0.65] },
  { encre: 'jaune', debut: 0.1, taille: 5.8, branches: 11, ecart: [-0.8, -0.2] },
  { encre: 'papier', debut: 0.15, taille: 3.9, branches: 10, ecart: [0, 0] },
];

/** Front qui ronge l'éclat depuis le centre : sa course, et la largeur sur laquelle l'encre se défait en points. */
const FRONT = { course: 14.5, fondu: 3, pas: 0.5 };

/**
 * Éclat de supernova : des étoiles d'encre s'ouvrent l'une après l'autre, mal calées, et se calent
 * d'un coup. Puis un front les ronge depuis le centre, jusqu'à ne laisser qu'une coquille.
 */
export function supernova(x: number, y: number): Effet {
  return {
    duree: 1.7,
    dessiner(ctx, t) {
      ctx.translate(x, y);
      const decalage = 1 - depasser(portion(t, 0.03, 0.24));
      const front = FRONT.course * portion(t, 0.26, 1) ** 1.6;
      for (const { encre, debut, taille, branches, ecart } of FEUILLES) {
        const ouverture = freiner(portion(t, debut, debut + 0.3));
        if (ouverture <= 0) continue;
        const rayon = taille * ouverture;
        ctx.save();
        ctx.translate(ecart[0] * decalage, ecart[1] * decalage);
        ctx.beginPath();
        eclat(ctx, rayon, branches, debut * 9 + t * 0.35);
        ctx.clip();
        ctx.scale(rayon, rayon);
        ctx.fillStyle = ENCRES[encre];
        ctx.beginPath();
        evider(ctx, front / rayon, FRONT.fondu / rayon, FRONT.pas / rayon);
        ctx.fill();
        ctx.restore();
      }
    },
  };
}

/** Carré plein percé d'un trou central, dont le bord se défait en points ; en rayons de l'éclat. */
function evider(chemin: CanvasPath, trou: number, fondu: number, pas: number): void {
  if (trou < 1.5) chemin.rect(-1.5, -1.5, 3, 3);
  if (trou <= 0) return;
  if (trou < 1.5) chemin.arc(0, 0, trou, 0, Math.PI * 2, true);
  tracerTrame(chemin, pas, (x, y) => {
    const distance = Math.hypot(x, y);
    return distance < trou + pas ? 2 * portion(distance, trou - fondu, trou) : 0;
  });
}

function eclat(ctx: CanvasRenderingContext2D, rayon: number, branches: number, angle: number): void {
  for (let i = 0; i < branches * 2; i++) {
    const a = angle + (i / (branches * 2)) * Math.PI * 2;
    const longue = i % 4 === 0 ? 1 : 0.8;
    const r = i % 2 === 0 ? rayon * longue : rayon * 0.56;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Petit « z » qui s'échappe d'un astre endormi. */
export function ronflement(x: number, y: number, taille: number): Effet {
  return {
    duree: 2.2,
    dessiner(ctx, t) {
      const visible = Math.min(portion(t, 0, 0.2), 1 - portion(t, 0.65, 1));
      ctx.translate(x + Math.sin(t * 7) * 0.16 + t * 0.35, y - t * 1.3);
      ctx.rotate(Math.sin(t * 5) * 0.2);
      ctx.globalAlpha = visible;
      ctx.font = `${taille * (0.6 + t * 0.6)}px Galindo`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ENCRES.papier;
      ctx.fillText('z', 0, 0);
    },
  };
}
