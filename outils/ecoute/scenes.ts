import { TOUS_LES_NIVEAUX, type Niveau } from '../../src/jeu/niveaux.ts';
import { REGLAGES_PAR_DEFAUT } from '../../src/jeu/reglages.ts';
import type { EffetSonore } from '../../src/son/contrat.ts';

type Geste = readonly [instant: number, effet: EffetSonore];

/** Ce qu'on fait jouer au moteur pour l'écouter hors ligne. */
export interface Scene {
  readonly duree: number;
  /** Volumes des deux curseurs ; seuls les effets sonnent par défaut, à plein volume. */
  readonly musique?: number;
  readonly effets?: number;
  readonly tension?: (t: number) => number;
  /** Effets à déclencher, dans l'ordre. */
  readonly gestes?: readonly Geste[];
}

function seul(effet: EffetSonore, duree: number): Scene {
  return { duree, gestes: [[0, effet]] };
}

function lisse(t: number, debut: number, fin: number): number {
  const x = Math.min(1, Math.max(0, (t - debut) / (fin - debut)));
  return x * x * (3 - 2 * x);
}

/** Des effets de toutes sortes, sans répit : une réaction en chaîne démesurée. */
export function composerRafale(nombre: number): EffetSonore[] {
  const effets: EffetSonore[] = [
    ...TOUS_LES_NIVEAUX.flatMap((niveau): EffetSonore[] => [
      { type: 'lacher', niveau },
      { type: 'impact', niveau, force: 0.7 },
      { type: 'fusion', niveau, chaine: 2 },
      { type: 'impact', niveau, force: 0.2 },
    ]),
    ...(['supernova', 'meteorite', 'onde', 'objetGagne', 'choisir', 'annuler', 'refus', 'record', 'fin'] as const).map(
      (type) => ({ type }),
    ),
    { type: 'etoile', niveau: 5 },
  ];
  return Array.from({ length: nombre }, (_, i) => effets[(i * 23) % effets.length]!);
}

/** Une minute de jeu ordinaire : lâchers, impacts, fusions de plus en plus grandes, un objet, un frisson. */
function gestesDePartie(): Geste[] {
  const gestes: Geste[] = [];
  const fusions: readonly (readonly [number, Niveau, number])[] = [
    [3.1, 2, 1], [6.4, 3, 1], [6.9, 4, 2], [11.2, 2, 1], [14.6, 5, 1], [15.1, 6, 2], [15.7, 7, 3],
    [21.3, 3, 1], [25.4, 8, 1], [31.2, 4, 1], [36.8, 9, 1], [41.5, 5, 1], [47.3, 10, 1],
  ];
  for (let i = 0; i < 38; i++) {
    const t = 1 + i * 1.45;
    const niveau = TOUS_LES_NIVEAUX[(i * 3) % 5]!;
    gestes.push([t, { type: 'lacher', niveau }]);
    for (const [j, force] of [0.55, 0.25, 0.12, 0.06].entries()) {
      gestes.push([t + 0.62 + j * 0.17, { type: 'impact', niveau, force }]);
    }
  }
  for (const [t, niveau, chaine] of fusions) gestes.push([t, { type: 'fusion', niveau, chaine }]);
  gestes.push([19, { type: 'objetGagne' }], [28, { type: 'choisir' }], [29.2, { type: 'etoile', niveau: 6 }]);
  return gestes.sort((a, b) => a[0] - b[0]);
}

export const SCENES: Readonly<Record<string, Scene>> = {
  bouton: seul({ type: 'bouton' }, 1),
  choisir: seul({ type: 'choisir' }, 1.5),
  annuler: seul({ type: 'annuler' }, 1.5),
  refus: seul({ type: 'refus' }, 1.5),
  'lacher-1': seul({ type: 'lacher', niveau: 1 }, 1.5),
  'lacher-5': seul({ type: 'lacher', niveau: 5 }, 1.5),
  'impact-1-doux': seul({ type: 'impact', niveau: 1, force: 0.15 }, 1.5),
  'impact-3-moyen': seul({ type: 'impact', niveau: 3, force: 0.5 }, 1.5),
  'impact-6-moyen': seul({ type: 'impact', niveau: 6, force: 0.5 }, 1.5),
  'impact-6-fort': seul({ type: 'impact', niveau: 6, force: 1 }, 1.5),
  'impact-11-fort': seul({ type: 'impact', niveau: 11, force: 1 }, 2),
  /** Une pile qui s'écroule : deux cents chocs en deux secondes. */
  grele: {
    duree: 4,
    gestes: Array.from({ length: 200 }, (_, i) => [
      i / 100,
      { type: 'impact', niveau: TOUS_LES_NIVEAUX[(i * 5) % 11]!, force: 0.1 + 0.9 * ((i * 0.618) % 1) },
    ]),
  },
  ...Object.fromEntries(
    TOUS_LES_NIVEAUX.slice(1).map((niveau) => [
      `fusion-${String(niveau).padStart(2, '0')}`,
      seul({ type: 'fusion', niveau, chaine: 1 }, 7),
    ]),
  ),
  chaine: {
    duree: 8,
    gestes: ([3, 4, 5, 6, 7, 8] as const).map((niveau, i) => [i * 0.5, { type: 'fusion', niveau, chaine: i + 1 }]),
  },
  etoile: seul({ type: 'etoile', niveau: 6 }, 5),
  meteorite: seul({ type: 'meteorite' }, 3),
  onde: seul({ type: 'onde' }, 3.5),
  'objet-gagne': seul({ type: 'objetGagne' }, 4),
  record: seul({ type: 'record' }, 8),
  fin: seul({ type: 'fin' }, 12),
  supernova: seul({ type: 'supernova' }, 12),
  /** Le pire des cas : tout à la fois, musique comprise, curseurs au maximum. */
  rafale: {
    duree: 12,
    musique: 1,
    tension: () => 1,
    gestes: composerRafale(200).map((effet, i) => [0.5 + i * 0.016, effet]),
  },
  /** Le pouls seul, de plus en plus pressant. */
  pouls: { duree: 16, tension: (t) => lisse(t, 0, 10) * (t < 13 ? 1 : 0) },
  musique: { duree: 110, musique: 1, effets: 0 },
  'musique-tension': { duree: 60, musique: 1, effets: 1, tension: (t) => lisse(t, 14, 30) - lisse(t, 38, 40) },
  /** Le mélange tel que le joueur l'entend, aux volumes d'origine. */
  partie: {
    duree: 64,
    musique: REGLAGES_PAR_DEFAUT.musique,
    effets: REGLAGES_PAR_DEFAUT.effets,
    tension: (t) => 0.8 * (lisse(t, 33, 38) - lisse(t, 44, 47)),
    gestes: gestesDePartie(),
  },
};
