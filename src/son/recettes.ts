import type { Hasard } from '../jeu/hasard.ts';
import type { Niveau } from '../jeu/niveaux.ts';
import { ELANS } from './contrat.ts';
import { frotte, hauteur, type Accord } from './harmonie.ts';
import type { Instrument, Note } from './note.ts';
import { entre } from './tirages.ts';

/**
 * Les effets écrits comme de petites partitions, en degrés de la gamme du moment.
 *
 * Un effet long peut traverser un changement d'accord : chaque note demande donc à l'harmonie ce qui
 * sonnera à son arrivée, et s'étouffe si l'accord suivant devait la faire grincer.
 */

/** L'accord qui sonnera tant de secondes après le début de l'effet. */
export type Harmonie = (retard: number) => Accord;

/** Au-delà, le timbre deviendrait perçant : la mélodie des chaînes s'y arrête. */
const DEGRE_MAX = 13;

const PAS_D_ECOUTE = 0.1;

/** Durée d'une note, écourtée au premier accord sur lequel elle grincerait. */
function tenir(harmonie: Harmonie, note: number, instant: number, duree: number): number {
  const accord = harmonie(instant);
  for (let t = PAS_D_ECOUTE; t < duree; t += PAS_D_ECOUTE) {
    const nouveau = harmonie(instant + t);
    if (nouveau !== accord && frotte(note, nouveau)) return t;
  }
  return duree;
}

function poser(
  harmonie: Harmonie,
  instrument: Instrument,
  instant: number,
  degre: number,
  intensite: number,
  duree: number,
): Note {
  const note = hauteur(harmonie(instant).gamme, Math.min(degre, DEGRE_MAX));
  return { instrument, instant, hauteur: note, intensite, duree: tenir(harmonie, note, instant, duree) };
}

/** Pose les quatre voix de l'accord à l'orgue. */
function poserNappe(harmonie: Harmonie, instant: number, intensite: number, duree: number): Note[] {
  return harmonie(instant).voix.map((voix) => ({
    instrument: 'orgue',
    instant,
    hauteur: voix,
    intensite,
    duree: tenir(harmonie, voix, instant, duree),
  }));
}

/** Pose la basse de l'accord, ronde et longue. */
function poserGrave(harmonie: Harmonie, instant: number, intensite: number, duree: number): Note {
  const { basse } = harmonie(instant);
  return {
    instrument: 'contrebasse',
    instant,
    hauteur: basse,
    intensite,
    duree: tenir(harmonie, basse, instant, duree),
  };
}

/** Ce qu'une fusion fait sonner ; une intensité nulle veut dire que l'instrument se tait. */
interface Etage {
  /** Nombre de notes du vibraphone, la dernière étant la note de tête. */
  readonly montee: number;
  readonly force: number;
  readonly resonance: number;
  /** Doublure de la note de tête au célesta. */
  readonly celesta: number;
  readonly grave: number;
  readonly nappe: number;
  /** Nombre de notes qui retombent après l'accord. */
  readonly traine: number;
}

/** De la note seule à l'accord ample. Pluton ne naît d'aucune fusion : il emprunte la voix de la Lune. */
const ETAGES: Readonly<Record<Niveau, Etage>> = {
  1: { montee: 1, force: 0.64, resonance: 1.1, celesta: 0, grave: 0, nappe: 0, traine: 0 },
  2: { montee: 1, force: 0.64, resonance: 1.1, celesta: 0, grave: 0, nappe: 0, traine: 0 },
  3: { montee: 1, force: 0.67, resonance: 1.4, celesta: 0.22, grave: 0, nappe: 0, traine: 0 },
  4: { montee: 2, force: 0.585, resonance: 1.6, celesta: 0, grave: 0, nappe: 0, traine: 0 },
  5: { montee: 2, force: 0.6, resonance: 1.8, celesta: 0.24, grave: 0, nappe: 0, traine: 0 },
  6: { montee: 3, force: 0.585, resonance: 2, celesta: 0.26, grave: 0, nappe: 0, traine: 0 },
  7: { montee: 3, force: 0.63, resonance: 2.2, celesta: 0.28, grave: 0.45, nappe: 0, traine: 0 },
  8: { montee: 4, force: 0.615, resonance: 2.5, celesta: 0.3, grave: 0.6, nappe: 0, traine: 0 },
  9: { montee: 5, force: 0.645, resonance: 2.8, celesta: 0.33, grave: 0.7, nappe: 0.45, traine: 0 },
  10: { montee: 5, force: 0.68, resonance: 3.1, celesta: 0.36, grave: 0.8, nappe: 0.6, traine: 3 },
  11: { montee: 6, force: 0.75, resonance: 3.6, celesta: 0.4, grave: 0.9, nappe: 0.8, traine: 6 },
};

/** Retombée d'une grande fusion, en degrés autour de la note de tête. */
const TRAINE: readonly number[] = [2, 0, 1, -1, 0, -2];

/**
 * Une fusion : des quartes empilées qui grimpent jusqu'à la note de tête.
 *
 * La tête monte d'un degré par niveau et d'un degré par maillon de la chaîne ; la matière s'épaissit
 * avec le niveau, d'une note seule à l'accord ample du Soleil.
 */
export function composerFusion(niveau: Niveau, chaine: number, harmonie: Harmonie): Note[] {
  const etage = ETAGES[niveau];
  const tete = Math.min(niveau - 2 + chaine - 1, DEGRE_MAX);
  const ecart = 0.075 - 0.004 * etage.montee;
  const arrivee = (etage.montee - 1) * ecart;
  const notes: Note[] = [];

  for (let i = 0; i < etage.montee; i++) {
    const avantTete = etage.montee - 1 - i;
    const intensite = etage.force * (1 - 0.75 * (avantTete / etage.montee));
    notes.push(
      poser(harmonie, 'vibraphone', i * ecart, tete - 2 * avantTete, intensite, etage.resonance + avantTete * ecart),
    );
  }
  if (etage.celesta > 0) {
    const octave = tete + 5 <= DEGRE_MAX ? tete + 5 : tete;
    notes.push(poser(harmonie, 'celesta', arrivee + 0.012, octave, etage.celesta, etage.resonance * 0.8));
  }
  if (etage.grave > 0) notes.push(poserGrave(harmonie, 0, etage.grave, etage.resonance * 0.9));
  if (etage.nappe > 0) notes.push(...poserNappe(harmonie, 0.02, etage.nappe, etage.resonance));
  for (const [i, pas] of TRAINE.slice(0, etage.traine).entries()) {
    const instant = arrivee + 0.42 + i * (0.17 + 0.012 * i);
    notes.push(poser(harmonie, 'celesta', instant, tete + pas, 0.32 - 0.035 * i, etage.resonance * 0.8));
  }
  return notes;
}

/** Un glissando léger, puis l'astre arrive au niveau suivant. */
export function composerEtoile(niveau: Niveau, harmonie: Harmonie): Note[] {
  const tete = Math.max(0, niveau - 2);
  const glissando = [-3, -2, -1, 0, 1, 2, 3, 4].map((pas, i) =>
    poser(harmonie, 'celesta', i * 0.043, tete + pas, 0.14 + 0.018 * i, 0.7),
  );
  return [
    ...glissando,
    poser(harmonie, 'vibraphone', ELANS.etoile - 0.06, tete - 2, 0.42, 1.6),
    poser(harmonie, 'vibraphone', ELANS.etoile, tete, 0.58, 2),
    poser(harmonie, 'celesta', ELANS.etoile + 0.01, tete + 5 <= DEGRE_MAX ? tete + 5 : tete, 0.22, 1.5),
  ];
}

/** Une montée qui s'accélère, un grand accord à la déflagration, puis une pluie de notes. */
export function composerSupernova(harmonie: Harmonie, hasard: Hasard): Note[] {
  const montee = [1, 2, 4, 5, 6, 8, 9, 11, 12].map((degre, i) =>
    poser(harmonie, 'celesta', 0.44 * (i / 8) ** 0.75, degre, 0.16 + 0.025 * i, 0.5),
  );
  const accord = [-1, 0, 2, 4, 5, 7].map((degre, i) =>
    poser(harmonie, 'vibraphone', ELANS.supernova + 0.02 * i, degre, 0.64, 4),
  );
  const gouttes = 20;
  let precedent = -1;
  const pluie = Array.from({ length: gouttes }, (_, i) => {
    const avancee = i / (gouttes - 1);
    const centre = 11 - 5 * avancee;
    let degre = Math.round(centre + entre(hasard, -2.4, 2.4));
    if (degre === precedent) degre += degre > centre ? -1 : 1;
    precedent = degre;
    const instant = 1.05 + 3.7 * avancee ** 1.2 + entre(hasard, 0, 0.05);
    return poser(harmonie, 'celesta', instant, degre, 0.46 - 0.3 * avancee, 1.8);
  });
  return [
    ...montee,
    poserGrave(harmonie, ELANS.supernova, 0.85, 4),
    ...poserNappe(harmonie, ELANS.supernova + 0.05, 0.7, 4.6),
    ...accord,
    ...pluie,
    poser(harmonie, 'vibraphone', 5.05, 5, 0.34, 3),
  ];
}

/** Les deux notes d'un objet gagné, juste après l'allumette. */
export function composerObjetGagne(harmonie: Harmonie): Note[] {
  return [
    poser(harmonie, 'vibraphone', 0.2, 5, 0.44, 1),
    poser(harmonie, 'vibraphone', 0.34, 8, 0.5, 1.6),
    poser(harmonie, 'celesta', 0.35, 13, 0.14, 1.2),
  ];
}

/** Une fanfare de poche, à trois temps. */
export function composerRecord(harmonie: Harmonie): Note[] {
  const appel = [
    [0, 3, 0.46, 0.9],
    [0.17, 5, 0.48, 0.9],
    [0.34, 7, 0.52, 1],
    [0.51, 8, 0.6, 1.8],
    [1.05, 7, 0.42, 0.9],
    [1.22, 8, 0.48, 1],
    [1.39, 10, 0.6, 2.6],
  ] as const;
  return [
    ...appel.map(([instant, degre, intensite, duree]) =>
      poser(harmonie, 'vibraphone', instant, degre, intensite, duree),
    ),
    poserGrave(harmonie, 0.51, 0.6, 1.6),
    ...poserNappe(harmonie, 0.45, 0.6, 1.1),
    poserGrave(harmonie, 1.39, 0.7, 2.2),
    ...poserNappe(harmonie, 1.34, 0.7, 2.4),
    poser(harmonie, 'celesta', 1.41, 13, 0.24, 1.8),
  ];
}

/** Les astres s'endorment : une descente qui ralentit et faiblit, puis une dernière étoile. */
export function composerFin(harmonie: Harmonie): Note[] {
  const descente = [
    [0, 9],
    [0.4, 8],
    [0.84, 7],
    [1.33, 5],
    [1.88, 4],
    [2.51, 2],
    [3.25, 0],
  ] as const;
  return [
    ...descente.map(([instant, degre], i) =>
      poser(harmonie, 'vibraphone', instant, degre, 0.54 - 0.04 * i, 2.6),
    ),
    ...poserNappe(harmonie, 0, 0.45, 3),
    poserGrave(harmonie, 0, 0.45, 2.4),
    ...poserNappe(harmonie, 3.1, 0.4, 3.2),
    poserGrave(harmonie, 3.25, 0.42, 3),
    poser(harmonie, 'celesta', 4.5, 10, 0.16, 2),
  ];
}

/** Entrer en visée : deux notes de feutre qui montent. */
export function composerChoix(harmonie: Harmonie): Note[] {
  return [
    poser(harmonie, 'feutre', 0, 5, 0.26, 0.16),
    poser(harmonie, 'feutre', 0.075, 7, 0.3, 0.2),
  ];
}

/** En sortir : les deux mêmes, qui redescendent. */
export function composerAnnulation(harmonie: Harmonie): Note[] {
  return [
    poser(harmonie, 'feutre', 0, 7, 0.24, 0.16),
    poser(harmonie, 'feutre', 0.075, 5, 0.22, 0.2),
  ];
}

/** « Non, non » : deux petits coups sourds sur la même note. */
export function composerRefus(harmonie: Harmonie): Note[] {
  return [
    poser(harmonie, 'feutre', 0, -3, 0.32, 0.09),
    poser(harmonie, 'feutre', 0.12, -3, 0.28, 0.12),
  ];
}
