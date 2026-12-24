import type { Hasard } from '../jeu/hasard.ts';
import { frotte, hauteur, type Accord, type NomSection } from './harmonie.ts';
import type { Instrument, Note } from './note.ts';
import { creerPlan, type MesurePrevue, type Motif } from './plan.ts';
import { chance, entre, parmi } from './tirages.ts';

export interface NoteDeMusique extends Note {
  /** Tension du jeu à partir de laquelle la note se tait : la musique s'amincit avec le danger. */
  readonly seuil: number;
}

export interface Mesure {
  readonly section: NomSection;
  readonly accord: Accord;
  readonly duree: number;
  readonly notes: readonly NoteDeMusique[];
}

export interface Compositeur {
  mesureSuivante(): Mesure;
}

/** Registre du chant, en degrés : du mi au-dessus du do central jusqu'à deux octaves au-dessus de ce do. */
const CHANT_MIN = 2;
const CHANT_MAX = 10;

/** Secondes au bout desquelles une lame qu'on n'étouffe pas s'est éteinte. */
const RESONANCE = 3.2;

/** La dernière mesure d'une section retient un peu le tempo. */
const RETENUE = 1.06;

/** Tessiture de la contrebasse. */
const BASSE_MIN = 43;
const BASSE_MAX = 57;

/** La nappe du souffle s'efface peu à peu, comme une respiration. */
const NAPPE_SOUFFLE = [0.42, 0.34, 0.36, 0.26];

/** Une note telle qu'on la pense, en temps de la mesure plutôt qu'en secondes. */
interface Trait {
  readonly instrument: Instrument;
  readonly temps: number;
  readonly hauteur: number;
  readonly intensite: number;
  readonly seuil: number;
  /** Durée en temps ; sans elle, la note résonne jusqu'à s'éteindre. */
  readonly tenue?: number;
  readonly depuis?: number;
}

/** Tout ce qu'il faut pour écrire une mesure. */
interface Page extends MesurePrevue {
  readonly hasard: Hasard;
  readonly suivant: Accord;
  poser(trait: Trait): void;
}

/** Fait rebondir un degré sur les bords du registre au lieu de l'écraser. */
function replier(degre: number): number {
  if (degre > CHANT_MAX) return 2 * CHANT_MAX - degre;
  return degre < CHANT_MIN ? 2 * CHANT_MIN - degre : degre;
}

/** Les croches se balancent un peu, comme dans un petit orchestre de salon. */
function balancer(temps: number): number {
  return temps % 1 === 0.5 ? temps + 0.07 : temps;
}

/** Chante quelques gestes. Une note longue se double parfois d'une quarte, ou s'annonce d'une petite note. */
function chanter(page: Page, gestes: Motif): void {
  const { hasard, passage, accord, role, decalage, poser } = page;
  for (const [temps, pas] of gestes) {
    const degre = replier(passage.depart + decalage + pas);
    const force = 0.46 + (temps === 0 ? 0.06 : 0) + 0.03 * decalage;
    const voix = { instrument: passage.chanteur, seuil: entre(hasard, 0.35, 0.95) };
    const note = (ecart: number): number => hauteur(accord.gamme, degre + ecart);
    const longue = gestes.length === 1 || (role === 'cadence' && pas === 0);

    if (longue && chance(hasard, 0.45)) {
      poser({ ...voix, temps, hauteur: note(0), intensite: 0.84 * force });
      poser({ ...voix, temps, hauteur: note(-2), intensite: 0.64 * force });
      continue;
    }
    poser({ ...voix, temps, hauteur: note(0), intensite: force });
    if (longue && temps > 0 && chance(hasard, 0.35)) {
      poser({ ...voix, temps: temps - 0.09, hauteur: note(-1), intensite: 0.5 * force, tenue: 0.5 });
    }
  }
}

/** Reprend le motif en lui retirant ou en lui déplaçant parfois un geste. */
function varier({ hasard, passage: { motif } }: Page): Motif {
  if (motif.length > 2 && chance(hasard, 0.3)) return motif.toSpliced(1, 1);
  if (!chance(hasard, 0.3)) return motif;
  const [temps, pas] = motif.at(-1)!;
  return [...motif.slice(0, -1), [temps, pas + parmi(hasard, [-1, 1])]];
}

/** Une basse par mesure, et de temps en temps une note d'appel vers la suivante. */
function ecrireBasse({ hasard, passage, accord, suivant, rang, derniere, poser }: Page): void {
  const souffle = passage.section === 'souffle';
  if (souffle ? rang > 0 : passage.accompagnement === 'rien' && rang % 2 === 1 && !derniere) return;
  poser({
    instrument: 'contrebasse',
    temps: 0,
    hauteur: accord.basse,
    intensite: souffle ? 0.4 : 0.58,
    seuil: entre(hasard, 0.8, 1),
    tenue: 2.2,
  });
  if (souffle || derniere || !chance(hasard, 0.22)) return;

  const classes = [accord.basse, ...accord.voix].map((voix) => voix % 12);
  let appel: number | null = null;
  for (let note = BASSE_MIN; note <= BASSE_MAX; note++) {
    if (!classes.includes(note % 12) || note === accord.basse || note === suivant.basse) continue;
    if (appel === null || Math.abs(note - suivant.basse) < Math.abs(appel - suivant.basse)) appel = note;
  }
  if (appel === null) return;
  poser({ instrument: 'contrebasse', temps: 2, hauteur: appel, intensite: 0.4, seuil: 0.5, tenue: 0.95 });
}

/** Les deux temps faibles de la valse, à peine posés. */
function bercer({ hasard, accord, derniere, poser }: Page): void {
  for (const temps of derniere ? [1] : [1, 2]) {
    if (temps === 2 && chance(hasard, 0.35)) continue;
    const seuil = entre(hasard, 0.2, 0.5);
    for (const voix of accord.voix.slice(1, 3)) {
      poser({ instrument: 'feutre', temps, hauteur: voix, intensite: 0.3 - 0.04 * temps, seuil, tenue: 0.9 });
    }
  }
}

/** La boîte à musique répond quand la mélodie se tait. */
function repondreEnBoite({ hasard, accord, poser }: Page): void {
  const depart = 6 + hasard.entier(2);
  const dessin = parmi(hasard, [[0, 2, 1], [2, 1, 0], [0, 1, 3]] as const);
  for (const [temps, pas] of dessin.entries()) {
    if (temps === 1 && chance(hasard, 0.4)) continue;
    const note = hauteur(accord.gamme, depart + pas);
    poser({ instrument: 'celesta', temps, hauteur: note, intensite: 0.24, seuil: entre(hasard, 0.1, 0.35) });
  }
}

/** Une note des ondes, qui glisse depuis sa voisine du dessus et s'éteint avec la mesure. */
function plaindre({ accord, poser }: Page, degre: number): void {
  poser({
    instrument: 'ondes',
    temps: 0.4,
    hauteur: hauteur(accord.gamme, degre),
    intensite: 0.4,
    seuil: 0.5,
    tenue: 2.3,
    depuis: hauteur(accord.gamme, degre + 1),
  });
}

/** Le souffle : une étoile au célesta, parfois une plainte qui descend d'un degré par mesure. */
function respirer(page: Page): void {
  const { hasard, passage, accord, rang, poser } = page;
  if (rang === 0 && chance(hasard, 0.6)) {
    poser({ instrument: 'celesta', temps: 1, hauteur: hauteur(accord.gamme, 10), intensite: 0.26, seuil: 0.3 });
  }
  if (passage.plainte && rang > 0) plaindre(page, passage.depart + 4 - rang);
}

function ecrireChant(page: Page): void {
  const { hasard, passage, rang, derniere, role } = page;
  switch (role) {
    case 'motif':
      return chanter(page, varier(page));
    case 'reponse':
      return chanter(page, passage.motif.slice(0, 2).map(([temps, pas]) => [temps, -pas] as const));
    case 'tenue':
      return chanter(page, [[chance(hasard, 0.7) ? 0 : 1, 0]]);
    case 'levee':
      return chanter(page, [[2, -1]]);
    case 'cadence':
      return chanter(page, [[0, 1], [1, 0]]);
    case 'silence':
      if (passage.plainte && rang === 3) plaindre(page, passage.depart + 2);
      else if (passage.accompagnement === 'boite' && !derniere && chance(hasard, 0.6)) repondreEnBoite(page);
  }
}

/** Écrit une mesure ; `suivant` est l'accord qui vient, sur lequel aucune note tenue ne doit grincer. */
function ecrireMesure(prevue: MesurePrevue, suivant: Accord, hasard: Hasard): Mesure {
  const { passage, accord, rang, derniere } = prevue;
  const souffle = passage.section === 'souffle';
  const noire = passage.noire * (derniere ? RETENUE : 1);
  const duree = 3 * noire;

  const intensite = souffle ? NAPPE_SOUFFLE[rang]! : 0.45;
  const notes: NoteDeMusique[] = accord.voix.map((voix) => ({
    instrument: 'orgue',
    instant: 0,
    duree,
    hauteur: voix,
    intensite,
    seuil: Infinity,
  }));

  function poser({ temps, tenue, ...note }: Trait): void {
    const instant = balancer(temps) * noire + entre(hasard, 0, 0.018);
    const resonance = tenue === undefined ? RESONANCE : tenue * noire;
    const grince = instant + resonance > duree && frotte(note.hauteur, suivant);
    notes.push({
      ...note,
      instant,
      duree: grince ? duree - instant : resonance,
      intensite: note.intensite + entre(hasard, -0.04, 0.04),
    });
  }

  const page: Page = { ...prevue, hasard, suivant, poser };
  ecrireBasse(page);
  if (souffle) respirer(page);
  else {
    if (passage.accompagnement === 'bercement') bercer(page);
    ecrireChant(page);
  }
  return { section: passage.section, accord, duree, notes };
}

/**
 * Compose la musique, une mesure à la fois.
 *
 * La grille est écrite ; la mélodie s'improvise à partir d'un motif par section, repris, décalé et coupé
 * de silences.
 */
export function creerCompositeur(hasard: Hasard): Compositeur {
  const plan = creerPlan(hasard);
  const prevues: MesurePrevue[] = [];
  return {
    mesureSuivante() {
      while (prevues.length < 2) prevues.push(...plan.sectionSuivante());
      return ecrireMesure(prevues.shift()!, prevues[0]!.accord, hasard);
    },
  };
}
