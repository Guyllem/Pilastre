import type { Hasard } from '../jeu/hasard.ts';
import { ACCORD_DE_REPOS, type Accord } from './harmonie.ts';
import type { Note } from './note.ts';
import { creerCompositeur, type Mesure, type NoteDeMusique } from './partition.ts';

export interface Musique {
  /** Programme les notes qui tombent bientôt ; `tension` décide de celles qui se taisent. */
  avancer(instant: number, tension: number): void;
  /** L'accord qui sonne, ou qui sonnera, à un instant donné. */
  accordA(instant: number): Accord;
}

/** Secondes programmées d'avance : assez pour absorber un accroc du jeu, assez peu pour suivre la tension. */
const HORIZON = 0.45;

/** Silence avant la toute première note. */
const PRELUDE = 0.2;

/** Marge laissée à une note qui se trouverait en retard. */
const MARGE = 0.03;

interface MesurePlacee {
  debut: number;
  readonly mesure: Mesure;
  /** Notes pas encore programmées, dans l'ordre. */
  readonly attente: NoteDeMusique[];
}

/**
 * Déroule la partition sur l'horloge du son, par petites tranches.
 *
 * Si l'ordonnanceur a dormi (pause, volume à zéro, gros accroc), toute la suite est repoussée : la
 * musique reprend où elle en était, sans rattraper les notes manquées.
 */
export function creerMusique(jouer: (note: Note, debut: number) => void, hasard: Hasard): Musique {
  const compositeur = creerCompositeur(hasard);
  let mesures: MesurePlacee[] = [];
  /** Heure à laquelle commencera la prochaine mesure composée ; `null` avant la première. */
  let suite: number | null = null;

  function composerJusqua(instant: number, depart: number): number {
    let debut = depart;
    while (debut <= instant) {
      const mesure = compositeur.mesureSuivante();
      mesures.push({ debut, mesure, attente: mesure.notes.toSorted((a, b) => a.instant - b.instant) });
      debut += mesure.duree;
    }
    return debut;
  }

  /** Repousse tout ce qui reste à jouer si la prochaine note est déjà passée. */
  function rattraperRetard(instant: number, fin: number): number {
    const enAttente = mesures.find(({ attente }) => attente.length > 0);
    const prochaine = enAttente ? enAttente.debut + enAttente.attente[0]!.instant : fin;
    if (prochaine >= instant) return fin;
    const report = instant + MARGE - prochaine;
    for (const placee of mesures) placee.debut += report;
    return fin + report;
  }

  return {
    avancer(instant, tension) {
      const horizon = instant + HORIZON;
      suite = composerJusqua(horizon, rattraperRetard(instant, suite ?? instant + PRELUDE));
      for (const { debut, attente } of mesures) {
        while (attente.length > 0 && debut + attente[0]!.instant < horizon) {
          const note = attente.shift()!;
          if (note.seuil > tension) jouer(note, debut);
        }
      }
      mesures = mesures.filter(({ debut, mesure }) => debut + mesure.duree > instant - 1);
    },
    accordA(instant) {
      if (suite === null) return ACCORD_DE_REPOS;
      suite = composerJusqua(instant, suite);
      return (mesures.findLast(({ debut }) => debut <= instant) ?? mesures[0]!).mesure.accord;
    },
  };
}
