import type { Niveau } from '../../../jeu/niveaux.ts';
import type { Expression, Visage } from '../contrat.ts';
import type { Encre } from '../../encres.ts';
import type { Point } from '../geometrie.ts';

/** Ce qui fait d'un astre quelqu'un, au-delà des réglages de son visage. */
export interface Caractere {
  /** Visage au repos. */
  readonly repos: Visage;
  /** Entorses de ce caractère aux expressions communes. */
  readonly accents: Partial<Record<Expression, Partial<Visage>>>;
  /** Regard naturel, dans le repère du visage. */
  readonly regard: Point;
  /** Tête penchée, en radians. */
  readonly inclinaison: number;
  /** Pente des yeux à mesure qu'ils se ferment : positive, le coin extérieur tombe. */
  readonly pente: number;
  /** Hauteur ajoutée aux deux sourcils, puis au seul sourcil droit, en fractions du rayon. */
  readonly front: number;
  readonly malice: number;
  /** Bouche de travers, en radians. */
  readonly rictus: number;
  /** Encre des joues quand le vermillon ne se verrait pas. */
  readonly joues?: Encre;
  /** Lourdes paupières, avec leur pli. */
  readonly paupiere?: boolean;
  readonly cils?: boolean;
  readonly grainDeBeaute?: boolean;
  /** Petite dent qui dépasse. */
  readonly quenotte?: boolean;
  /** Rangée de dents quand il rit. */
  readonly dents?: boolean;
  /** Second reflet dans les yeux. */
  readonly songeur?: boolean;
  /** Reflets qui ne regardent pas du même côté. */
  readonly louche?: boolean;
}

const NEUTRE: Visage = {
  ouverture: 1,
  rire: 0,
  plisse: 0,
  sourcils: 0,
  sourcilsVisibles: 0,
  courbe: 0.4,
  largeurBouche: 1,
  bouche: 0,
  rondeur: 0,
  joues: 0.7,
  goutte: 0,
  tremblement: 0,
};

const ORDINAIRE = {
  accents: {},
  regard: [0, 0],
  inclinaison: 0,
  pente: 0,
  front: 0,
  malice: 0,
  rictus: 0,
} as const;

export const CARACTERES: Readonly<Record<Niveau, Caractere>> = {
  /** Pluton : timide, un peu boudeur, de grands yeux. */
  1: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      ouverture: 1.12,
      sourcils: 0.8,
      sourcilsVisibles: 0.8,
      courbe: -0.6,
      largeurBouche: 0.5,
      joues: 0.9,
    },
    accents: { joie: { bouche: 0.15, largeurBouche: 0.7, sourcils: 0.6, sourcilsVisibles: 0.7 } },
    regard: [-0.25, 0.1],
  },
  /** Lune : ensommeillée, le sourire doux. */
  2: {
    ...ORDINAIRE,
    repos: { ...NEUTRE, ouverture: 0.31, rire: -1, courbe: 0.7, largeurBouche: 0.75, joues: 0.6 },
    accents: { joie: { bouche: 0.25, largeurBouche: 0.8 } },
    pente: 0.24,
    paupiere: true,
  },
  /** Mercure : vif et pressé, le sourcil décidé. */
  3: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      ouverture: 0.95,
      sourcils: -0.55,
      sourcilsVisibles: 1,
      courbe: 0.5,
      largeurBouche: 0.8,
      joues: 0.4,
    },
    regard: [0.35, -0.1],
    malice: 0.07,
    rictus: -0.16,
  },
  /** Mars : fougueux, toujours prêt à montrer sa dent. */
  4: {
    ...ORDINAIRE,
    repos: { ...NEUTRE, ouverture: 0.9, sourcils: -1, sourcilsVisibles: 1, courbe: -0.35, joues: 0.5 },
    accents: { joie: { sourcils: -0.6, sourcilsVisibles: 1 } },
    joues: 'brun',
    quenotte: true,
  },
  /** Vénus : coquette. */
  5: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      ouverture: 0.82,
      rire: 0.3,
      sourcils: 0.2,
      sourcilsVisibles: 0.5,
      courbe: 0.8,
      largeurBouche: 0.6,
      joues: 1,
    },
    accents: { joie: { bouche: 0.35, largeurBouche: 0.75 }, surprise: { bouche: 0.7, largeurBouche: 0.75 } },
    regard: [0.2, -0.1],
    front: 0.05,
    cils: true,
    grainDeBeaute: true,
  },
  /** Terre : joyeuse, la bouche ouverte. */
  6: {
    ...ORDINAIRE,
    repos: { ...NEUTRE, courbe: 1, bouche: 0.7, joues: 0.9 },
    accents: { joie: { bouche: 1, largeurBouche: 1.2 } },
  },
  /** Neptune : rêveur, le regard au loin. */
  7: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      ouverture: 0.86,
      rire: -0.4,
      sourcils: 0.45,
      sourcilsVisibles: 0.7,
      courbe: 0.35,
      largeurBouche: 0.6,
    },
    accents: { joie: { bouche: 0.3, largeurBouche: 0.8 } },
    regard: [0.7, -0.8],
    front: 0.02,
    songeur: true,
  },
  /** Uranus : étourdi, la tête penchée, la bouche en « o ». */
  8: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      ouverture: 1.08,
      sourcils: 0.35,
      sourcilsVisibles: 0.9,
      courbe: 0,
      largeurBouche: 0.6,
      bouche: 0.5,
      rondeur: 1,
      joues: 0.8,
    },
    inclinaison: -0.2,
    malice: 0.08,
    louche: true,
  },
  /** Saturne : fier et serein, les yeux mi-clos. */
  9: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      ouverture: 0.42,
      rire: 0.9,
      sourcils: 0.1,
      sourcilsVisibles: 0.9,
      courbe: 0.75,
      largeurBouche: 0.8,
      joues: 0.6,
    },
    accents: { joie: { bouche: 0.4 } },
    pente: -0.08,
  },
  /** Jupiter : jovial, toutes dents dehors. */
  10: {
    ...ORDINAIRE,
    repos: {
      ...NEUTRE,
      sourcils: 0.1,
      sourcilsVisibles: 1,
      courbe: 1,
      largeurBouche: 1.5,
      bouche: 0.65,
      joues: 0.9,
    },
    accents: { joie: { bouche: 1, largeurBouche: 1.6 }, surprise: { bouche: 1.1, largeurBouche: 1.2 } },
    dents: true,
  },
  /** Soleil : radieux, généreux. */
  11: {
    ...ORDINAIRE,
    repos: { ...NEUTRE, ouverture: 0.95, rire: 0.7, courbe: 1, largeurBouche: 1.35, bouche: 0.55, joues: 1 },
    accents: { joie: { bouche: 1, largeurBouche: 1.5 } },
  },
};
