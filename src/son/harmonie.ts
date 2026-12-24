/**
 * L'harmonie du jeu, partagée par la musique et par les effets.
 *
 * Toute la pièce tient sur une idée : cinq gammes de cinq notes qui ont le do en commun et ne
 * diffèrent de leur voisine que d'un demi-ton. Une mélodie s'écrit donc en « degrés » (0 pour le do
 * central, 5 pour le do suivant) et change de couleur avec l'accord, sans jamais changer de forme.
 * Les hauteurs sont des numéros MIDI : 60 pour le do central, 69 pour le la à 440 Hz.
 */

/** Cinq classes de hauteur montantes, à partir du do (0). Aucune n'est à un demi-ton d'une autre. */
export type Gamme = readonly [number, number, number, number, number];

/** De la plus claire à la plus sombre. */
export const GAMMES = {
  claire: [0, 2, 4, 7, 9],
  tendre: [0, 2, 5, 7, 9],
  veloutee: [0, 2, 5, 7, 10],
  bleue: [0, 3, 5, 7, 10],
  profonde: [0, 3, 5, 8, 10],
} as const satisfies Record<string, Gamme>;

export interface Accord {
  readonly nom: string;
  readonly basse: number;
  /** Quatre voix conduites : la même position passe d'un accord à l'autre par petits pas. */
  readonly voix: readonly [number, number, number, number];
  /** Les notes que la mélodie et les effets peuvent poser sur cet accord. */
  readonly gamme: Gamme;
}

export type NomSection = 'berceuse' | 'orbite' | 'faceCachee' | 'souffle';

const FA: Accord = { nom: 'Fa maj9', basse: 53, voix: [57, 60, 64, 67], gamme: GAMMES.claire };
const RE_BEMOL: Accord = { nom: 'Ré♭ maj9', basse: 49, voix: [56, 60, 63, 65], gamme: GAMMES.profonde };
const DO_SUSPENDU: Accord = { nom: 'Do 9sus4', basse: 48, voix: [58, 62, 65, 67], gamme: GAMMES.tendre };
const DO_SUSPENDU_GRAVE: Accord = { ...DO_SUSPENDU, voix: [55, 58, 62, 65] };

/** Une mesure par accord. */
export const SECTIONS: Readonly<Record<NomSection, readonly Accord[]>> = {
  /** Le thème : la basse descend l'escalier du sommeil, de fa à sol, puis remonte. */
  berceuse: [
    FA,
    { nom: 'Do/Mi', basse: 52, voix: [55, 60, 62, 67], gamme: GAMMES.claire },
    { nom: 'Ré m9', basse: 50, voix: [53, 60, 64, 69], gamme: GAMMES.claire },
    { nom: 'La m7/Do', basse: 48, voix: [55, 60, 64, 69], gamme: GAMMES.claire },
    { nom: 'Si♭ maj7', basse: 46, voix: [58, 62, 65, 69], gamme: GAMMES.tendre },
    { nom: 'Fa maj9/La', basse: 45, voix: [57, 60, 64, 67], gamme: GAMMES.claire },
    { nom: 'Sol m9', basse: 43, voix: [58, 62, 65, 69], gamme: GAMMES.tendre },
    DO_SUSPENDU,
  ],
  /** Le départ : tout glisse une tierce plus loin, vers ré bémol et la bémol. */
  orbite: [
    RE_BEMOL,
    { nom: 'La♭ maj7/Do', basse: 48, voix: [56, 60, 63, 67], gamme: GAMMES.bleue },
    { nom: 'Si♭ m7', basse: 46, voix: [56, 61, 65, 68], gamme: GAMMES.profonde },
    { nom: 'Mi♭ 9sus4', basse: 51, voix: [56, 61, 65, 70], gamme: GAMMES.profonde },
    { nom: 'La♭ maj9', basse: 44, voix: [55, 60, 63, 70], gamme: GAMMES.bleue },
    { nom: 'Ré♭ maj9', basse: 49, voix: [53, 60, 63, 68], gamme: GAMMES.profonde },
    { nom: 'Sol m9', basse: 43, voix: [53, 58, 62, 69], gamme: GAMMES.tendre },
    DO_SUSPENDU_GRAVE,
  ],
  /** La face cachée : ré mineur, et l'échappée lointaine de mi bémol. */
  faceCachee: [
    { nom: 'Ré m7', basse: 50, voix: [57, 60, 65, 69], gamme: GAMMES.claire },
    { nom: 'La m7', basse: 45, voix: [57, 60, 64, 67], gamme: GAMMES.claire },
    { nom: 'Si♭ maj9', basse: 46, voix: [57, 60, 62, 65], gamme: GAMMES.tendre },
    { nom: 'Mi♭ maj9', basse: 51, voix: [55, 58, 62, 65], gamme: GAMMES.veloutee },
    { nom: 'Ré m9', basse: 50, voix: [53, 57, 60, 64], gamme: GAMMES.claire },
    { nom: 'Sol m7', basse: 43, voix: [53, 58, 62, 65], gamme: GAMMES.tendre },
    { nom: 'Mi♭ maj9', basse: 51, voix: [55, 58, 62, 65], gamme: GAMMES.veloutee },
    DO_SUSPENDU_GRAVE,
  ],
  /** La respiration : quatre mesures où presque tout se tait. */
  souffle: [
    FA,
    { nom: 'Fa 6/9', basse: 53, voix: [57, 60, 62, 67], gamme: GAMMES.claire },
    RE_BEMOL,
    DO_SUSPENDU,
  ],
};

/** L'accord sur lequel sonnent les effets quand la musique est coupée. */
export const ACCORD_DE_REPOS: Accord = FA;

/** Hauteur d'un degré dans une gamme ; les degrés négatifs descendent sous le do central. */
export function hauteur(gamme: Gamme, degre: number): number {
  const octave = Math.floor(degre / gamme.length);
  return 60 + 12 * octave + gamme[degre - octave * gamme.length]!;
}

export function frequence(hauteur: number): number {
  return 440 * 2 ** ((hauteur - 69) / 12);
}

/** Dit si une note grince sur un accord : elle tombe un demi-ton au-dessus d'une de ses notes. */
export function frotte(hauteur: number, accord: Accord): boolean {
  return [accord.basse, ...accord.voix].some((voix) => (hauteur - voix + 120) % 12 === 1);
}
