import type { Niveau } from '../jeu/niveaux.ts';
import { portion } from './courbes.ts';

/** Petit mouvement de tête involontaire. */
export interface Manie {
  /** Tête tournée de côté, puis baissée, dans l'unité du regard (-1 à 1). */
  readonly lacet: number;
  readonly tangage: number;
  /** Tête penchée, en radians. */
  readonly penche: number;
  /** Paupières qui tombent d'elles-mêmes, 0 à 1. */
  readonly lourdeur: number;
}

/** Va de 0 à 1 puis revient, une fois par période, entre deux instants donnés en fraction de période. */
function elan(temps: number, periode: number, debut: number, fin: number): number {
  const avancee = portion((temps / periode) % 1, debut, fin);
  return (1 - Math.cos(avancee * 2 * Math.PI)) / 2;
}

/** Va-et-vient régulier entre -1 et 1. */
function balancement(temps: number, periode: number, decalage = 0): number {
  return Math.sin((temps / periode + decalage) * Math.PI * 2);
}

/** Au repos, chacun a la sienne : elle ne se voit guère, mais elle dit qui il est. */
const MANIES: Readonly<Record<Niveau, (temps: number) => Partial<Manie>>> = {
  /** Pluton détourne les yeux. */
  1: (t) => ({ lacet: -0.55 * elan(t, 5.5, 0.4, 0.8), tangage: 0.4 * elan(t, 5.5, 0.4, 0.8) }),
  /** La Lune pique du nez, puis se redresse d'un coup. */
  2: (t) => {
    const phase = (t / 7) % 1;
    const chute = phase ** 2 * (1 - portion(phase, 0.9, 0.96));
    return { tangage: 0.9 * chute, penche: -0.09 * chute, lourdeur: chute };
  },
  /** Mercure guette à droite, à gauche, à droite. */
  3: (t) => ({ lacet: 0.35 * Math.tanh(5 * balancement(t, 3.4)), penche: 0.02 * balancement(t, 3.4) }),
  /** Mars souffle fort par le nez. */
  4: (t) => ({ tangage: 0.22 * Math.abs(balancement(t, 2.2)), penche: 0.035 * elan(t, 4.4, 0.6, 0.75) }),
  /** Vénus se balance en minaudant. */
  5: (t) => ({ lacet: 0.35 * balancement(t, 4.8), penche: 0.055 * balancement(t, 4.8) }),
  /** La Terre sautille. */
  6: (t) => ({ tangage: -0.28 * Math.abs(balancement(t, 1.9)) }),
  /** Neptune suit quelque chose, très loin. */
  7: (t) => ({ lacet: 0.4 * balancement(t, 11), tangage: 0.25 * balancement(t, 7.6, 0.2) }),
  /** Uranus dodeline. */
  8: (t) => ({ lacet: 0.3 * balancement(t, 3.7, 0.15), penche: 0.11 * balancement(t, 3.7) }),
  /** Saturne prend de grands airs. */
  9: (t) => ({ tangage: -0.18 * balancement(t, 8.5), penche: -0.02 * balancement(t, 8.5) }),
  /** Jupiter glousse. */
  10: (t) => ({ tangage: 0.24 * elan(t, 4.6, 0.5, 0.9) * Math.abs(balancement(t, 0.72)) }),
  /** Le Soleil respire. */
  11: (t) => ({ tangage: -0.16 * balancement(t, 5.2) }),
};

/** Manie d'un astre à un instant donné, atténuée selon sa tranquillité (0 : aucune, 1 : tout entière). */
export function manieDe(niveau: Niveau, temps: number, tranquillite: number): Manie {
  const { lacet = 0, tangage = 0, penche = 0, lourdeur = 0 } = MANIES[niveau](temps);
  return {
    lacet: lacet * tranquillite,
    tangage: tangage * tranquillite,
    penche: penche * tranquillite,
    lourdeur: lourdeur * tranquillite,
  };
}
