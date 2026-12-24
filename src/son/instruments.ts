import { Voix, frapper, soutenir, type Atelier } from './atelier.ts';
import { frequence } from './harmonie.ts';
import type { Instrument, Note } from './note.ts';

/** Où se branche chaque instrument ; l'orgue a une sortie par oreille. */
export type Sorties = Readonly<Record<Exclude<Instrument, 'orgue'>, AudioNode>> & {
  readonly orgue: readonly [gauche: AudioNode, droite: AudioNode];
};

/** Une lame de métal frappée par une mailloche douce. */
interface Lame {
  readonly volume: number;
  readonly attaque: number;
  /** Secondes d'extinction au do central ; une lame plus aiguë, ou jouée plus court, s'éteint plus vite. */
  readonly extinction: number;
  /** Rapport à la fondamentale, niveau et extinction relatifs. */
  readonly partiels: readonly (readonly [rapport: number, niveau: number, extinction: number])[];
}

const LAMES: Readonly<Record<'vibraphone' | 'celesta', Lame>> = {
  vibraphone: {
    volume: 0.5,
    attaque: 0.007,
    extinction: 3.8,
    partiels: [
      [1, 1, 1],
      [4, 0.11, 0.2],
      [10, 0.025, 0.05],
    ],
  },
  celesta: {
    volume: 0.4,
    attaque: 0.004,
    extinction: 2.8,
    partiels: [
      [1, 1, 1],
      [2, 0.08, 0.6],
      [4, 0.14, 0.2],
    ],
  },
};

/** Une corde pincée du bout du doigt, ou un marteau de feutre. */
interface Corde {
  readonly volume: number;
  readonly attaque: number;
  readonly extinction: number;
  /** Ouverture du filtre à l'attaque puis au repos, en multiples de la fondamentale. */
  readonly ouverture: readonly [attaque: number, repos: number];
}

const CORDES: Readonly<Record<'contrebasse' | 'feutre', Corde>> = {
  contrebasse: { volume: 0.42, attaque: 0.016, extinction: 2.4, ouverture: [6, 2.2] },
  feutre: { volume: 0.34, attaque: 0.01, extinction: 1.3, ouverture: [4.5, 1.8] },
};

const VOLUME_ORGUE = 0.066;
const VOLUME_ONDES = 0.14;

/** Au-delà, un partiel n'apporterait que du mordant. */
const PARTIEL_MAX = 4800;

/** Désaccord des deux tuyaux de chaque note d'orgue, en cents : le battement lent qui la réchauffe. */
const DESACCORD = 3;

/** Part du second tuyau : à égalité, les deux s'annuleraient par moments sur un seul haut-parleur. */
const SECOND_TUYAU = 0.45;

/** Une note jouée fort sonne plus fort, et un peu plus que proportionnellement. */
function crete(volume: number, intensite: number): number {
  return volume * intensite ** 1.4;
}

function jouerLame(atelier: Atelier, sortie: AudioNode, lame: Lame, note: Note, instant: number): void {
  const f = frequence(note.hauteur);
  const extinction = Math.min(lame.extinction * (262 / f) ** 0.4, 0.2 + 1.3 * note.duree);
  const voix = new Voix(atelier);
  const place = voix.place(Math.max(-0.35, Math.min(0.35, (note.hauteur - 70) / 45)));
  place.connect(sortie);
  for (const [rapport, niveau, duree] of lame.partiels) {
    if (f * rapport > PARTIEL_MAX) continue;
    const mordant = rapport === 1 ? 1 : 0.3 + note.intensite;
    const enveloppe = voix.gain();
    const fin = frapper(enveloppe.gain, {
      instant,
      crete: crete(lame.volume, note.intensite) * niveau * mordant,
      attaque: lame.attaque,
      extinction: extinction * duree,
      etouffoir: note.duree,
    });
    voix.oscillateur('sinus', f * rapport, instant, fin).connect(enveloppe).connect(place);
  }
}

function jouerCorde(atelier: Atelier, sortie: AudioNode, corde: Corde, note: Note, instant: number): void {
  const f = frequence(note.hauteur);
  const voix = new Voix(atelier);
  const enveloppe = voix.gain();
  const fin = frapper(enveloppe.gain, {
    instant,
    crete: crete(corde.volume, note.intensite),
    attaque: corde.attaque,
    extinction: Math.max(corde.extinction, note.duree),
    etouffoir: note.duree,
  });
  const [attaque, repos] = corde.ouverture;
  const filtre = voix.filtre('lowpass', f * repos, 0.5);
  filtre.frequency.setValueAtTime(f * (repos + (attaque - repos) * note.intensite), instant);
  filtre.frequency.setTargetAtTime(f * repos, instant, 0.12);
  const source = voix.oscillateur('corde', f * 1.012, instant, fin);
  source.frequency.setTargetAtTime(f, instant, 0.02);
  source.connect(filtre).connect(enveloppe).connect(sortie);
}

function jouerOrgue(atelier: Atelier, sorties: Sorties['orgue'], note: Note, instant: number): void {
  const voix = new Voix(atelier);
  for (const [i, sortie] of sorties.entries()) {
    const enveloppe = voix.gain();
    const fin = soutenir(enveloppe.gain, {
      instant,
      niveau: VOLUME_ORGUE * note.intensite * (i === note.hauteur % 2 ? 1 : SECOND_TUYAU),
      attaque: Math.min(0.8, note.duree * 0.32),
      duree: note.duree,
      relache: Math.min(1.4, note.duree * 0.7),
    });
    const source = voix.oscillateur('orgue', frequence(note.hauteur), instant, fin);
    source.detune.value = i === 0 ? -DESACCORD : DESACCORD;
    source.connect(enveloppe).connect(sortie);
  }
}

/** Les ondes Martenot : un son qui naît de rien, glisse jusqu'à sa note et se met à trembler. */
function jouerOndes(atelier: Atelier, sortie: AudioNode, note: Note, instant: number): void {
  const f = frequence(note.hauteur);
  const voix = new Voix(atelier);
  const enveloppe = voix.gain();
  const fin = soutenir(enveloppe.gain, {
    instant,
    niveau: crete(VOLUME_ONDES, note.intensite),
    attaque: 0.4,
    duree: note.duree,
    relache: 0.6,
  });
  const source = voix.oscillateur('ondes', frequence(note.depuis ?? note.hauteur), instant, fin);
  source.frequency.setTargetAtTime(f, instant + 0.05, 0.09);
  const tremblement = voix.gain();
  tremblement.gain.setValueAtTime(0, instant + 0.4);
  tremblement.gain.linearRampToValueAtTime(f * 0.008, instant + 1.1);
  voix.oscillateur('sinus', 5.4, instant, fin).connect(tremblement).connect(source.frequency);
  source.connect(enveloppe).connect(sortie);
}

/** Joue une note de partition ; `origine` est l'heure de la mesure ou de l'effet qui la porte. */
export function jouerNote(atelier: Atelier, sorties: Sorties, note: Note, origine: number): void {
  const instant = origine + note.instant;
  const { instrument } = note;
  if (instrument === 'orgue') jouerOrgue(atelier, sorties.orgue, note, instant);
  else if (instrument === 'ondes') jouerOndes(atelier, sorties.ondes, note, instant);
  else if (instrument === 'vibraphone' || instrument === 'celesta')
    jouerLame(atelier, sorties[instrument], LAMES[instrument], note, instant);
  else jouerCorde(atelier, sorties[instrument], CORDES[instrument], note, instant);
}
