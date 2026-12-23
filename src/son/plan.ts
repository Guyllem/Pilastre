import type { Hasard } from '../jeu/hasard.ts';
import { SECTIONS, type Accord, type NomSection } from './harmonie.ts';
import { chance, creerPioche, entre } from './tirages.ts';

/** Un geste de la mélodie : son temps dans la mesure (de 0 à 3) et son écart au départ, en degrés. */
export type Geste = readonly [temps: number, pas: number];
export type Motif = readonly Geste[];

/** Les cellules de la berceuse. Une blanche puis une noire, c'est le balancement du berceau. */
const MOTIFS: readonly Motif[] = [
  [[0, 0], [2, 1]],
  [[0, 0], [2, -1]],
  [[0, 0], [1, 2]],
  [[0, 0], [1, -1], [2, -2]],
  [[0, 0], [1.5, 1], [2, 0]],
  [[0, 0], [2, 1], [2.5, 2]],
  [[1, 0], [2, 1]],
];

/** Ce que fait la mélodie pendant une mesure. */
export type Role = 'motif' | 'reponse' | 'tenue' | 'levee' | 'cadence' | 'silence';

/** Rôle de chaque mesure, et décalage du départ en degrés. */
type Phrase = readonly (readonly [role: Role, decalage: number])[];

const ENTREE_TARDIVE: Phrase = [
  ['silence', 0], ['levee', 0], ['tenue', 1], ['silence', 0],
  ['motif', 2], ['reponse', 1], ['cadence', 0], ['silence', 0],
];

const PHRASES: readonly Phrase[] = [
  ENTREE_TARDIVE,
  [
    ['motif', 0], ['silence', 0], ['motif', -1], ['silence', 0],
    ['motif', 1], ['reponse', 2], ['cadence', 0], ['silence', 0],
  ],
  [
    ['tenue', 0], ['silence', 0], ['motif', 1], ['silence', 0],
    ['tenue', 2], ['motif', 0], ['cadence', -1], ['silence', 0],
  ],
  [
    ['motif', 0], ['silence', 0], ['reponse', 1], ['silence', 0],
    ['motif', 2], ['tenue', 1], ['cadence', 0], ['silence', 0],
  ],
  [
    ['tenue', 1], ['silence', 0], ['silence', 0], ['silence', 0],
    ['motif', 0], ['silence', 0], ['cadence', 1], ['silence', 0],
  ],
];

const PHRASE_SOUFFLE: Phrase = SECTIONS.souffle.map(() => ['silence', 0]);

/** Chance qu'une section laisse entendre la plainte lointaine des ondes. */
const CHANCE_PLAINTE: Readonly<Record<NomSection, number>> = {
  berceuse: 0.1,
  orbite: 0.35,
  faceCachee: 0.6,
  souffle: 0.5,
};

/** Les choix qui valent pour toute une section : ils lui donnent sa couleur et son unité. */
export interface Passage {
  readonly section: NomSection;
  /** Durée d'une noire, en secondes. */
  readonly noire: number;
  readonly motif: Motif;
  /** Degré autour duquel tourne la mélodie. */
  readonly depart: number;
  readonly chanteur: 'vibraphone' | 'celesta';
  readonly accompagnement: 'bercement' | 'boite' | 'rien';
  readonly plainte: boolean;
}

export interface MesurePrevue {
  readonly passage: Passage;
  readonly accord: Accord;
  /** Place dans la section, à partir de 0. */
  readonly rang: number;
  readonly derniere: boolean;
  readonly role: Role;
  readonly decalage: number;
}

/**
 * Prévoit la forme de la musique, sans fin : deux sections au plus, puis un souffle.
 *
 * Motifs, phrases et accompagnements sont tirés chacun de leur côté, sans remise. Leurs combinaisons
 * se renouvellent sans cesse, et la même grille ne fait jamais entendre deux fois la même musique.
 */
export function creerPlan(hasard: Hasard): { sectionSuivante(): MesurePrevue[] } {
  const piocherSection = creerPioche<NomSection>(hasard, ['berceuse', 'orbite', 'berceuse', 'faceCachee']);
  const piocherPhrase = creerPioche(hasard, PHRASES);
  const piocherMotif = creerPioche(hasard, MOTIFS);
  const piocherAccompagnement = creerPioche(hasard, ['bercement', 'boite', 'bercement', 'rien'] as const);
  let depuisSouffle = 0;

  function prevoir(passage: Passage, phrase: Phrase): MesurePrevue[] {
    depuisSouffle = passage.section === 'souffle' ? 0 : depuisSouffle + 1;
    return SECTIONS[passage.section].map((accord, rang) => {
      const [role, decalage] = phrase[rang]!;
      return { passage, accord, rang, derniere: rang === phrase.length - 1, role, decalage };
    });
  }

  function choisirPassage(section: NomSection): Passage {
    return {
      section,
      noire: 60 / entre(hasard, 66.5, 71.5),
      motif: piocherMotif(),
      depart: 4 + hasard.entier(4),
      chanteur: chance(hasard, 0.8) ? 'vibraphone' : 'celesta',
      accompagnement: piocherAccompagnement(),
      plainte: chance(hasard, CHANCE_PLAINTE[section]),
    };
  }

  let ouverture = true;
  return {
    sectionSuivante() {
      if (ouverture) {
        ouverture = false;
        const passage = choisirPassage('berceuse');
        return prevoir({ ...passage, chanteur: 'vibraphone', accompagnement: 'bercement' }, ENTREE_TARDIVE);
      }
      if (depuisSouffle === 2 || (depuisSouffle === 1 && chance(hasard, 0.3))) {
        return prevoir({ ...choisirPassage('souffle'), accompagnement: 'rien' }, PHRASE_SOUFFLE);
      }
      return prevoir(choisirPassage(piocherSection()), piocherPhrase());
    },
  };
}
