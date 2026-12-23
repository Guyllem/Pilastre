import type { Niveau } from '../jeu/niveaux.ts';
import type { Atelier } from './atelier.ts';
import { buller, choquer, craquerAllumette, deflagrer, onduler, souffler } from './bruitages.ts';
import { ELANS, type EffetSonore } from './contrat.ts';
import { borner } from './dynamique.ts';
import { frequence, hauteur, type Accord } from './harmonie.ts';
import { creerLimiteurImpacts } from './impacts.ts';
import { jouerNote } from './instruments.ts';
import type { SortiesEffets } from './mixage.ts';
import type { Note } from './note.ts';
import {
  composerAnnulation,
  composerChoix,
  composerEtoile,
  composerFin,
  composerFusion,
  composerObjetGagne,
  composerRecord,
  composerRefus,
  composerSupernova,
  type Harmonie,
} from './recettes.ts';
import { entre } from './tirages.ts';

export interface Effets {
  jouer(effet: EffetSonore, instant: number): void;
  /** Crée les notes des grands effets dont l'heure approche. */
  avancer(instant: number): void;
  /** Oublie les notes qui n'ont pas encore été créées. */
  abandonner(): void;
}

/** Deux fusions plus proches que cela s'égrènent au lieu de s'additionner. */
const ECART_FUSIONS = 0.06;

/** Nombre de voix au-delà duquel une petite fusion se réduit à son vibraphone. */
const VOIX_CONFORTABLES = 50;

/** Au-delà, les effets courants se taisent ; les grands moments gardent une réserve. */
const VOIX_MAX = 90;
const VOIX_MAX_GRANDS_MOMENTS = 150;

/** Niveau à partir duquel une fusion est un grand moment. */
const GRANDE_FUSION = 8;

/** L'accord entendu avec un effet est celui des instants qui suivent, pas celui qui finit. */
const ANTICIPATION = 0.12;

/** Une supernova compte une quarantaine de notes : les plus lointaines ne sont créées qu'à leur approche. */
const HORIZON = 0.35;

/** Chaîne au-delà de laquelle plus rien ne change. */
const CHAINE_MAX = 99;

/** Ce qui revient sans cesse, et peut se taire quand tout sonne déjà : lâchers, chocs et petites fusions. */
function estCourant(effet: EffetSonore): boolean {
  return effet.type === 'fusion' ? effet.niveau < GRANDE_FUSION : effet.type === 'lacher' || effet.type === 'impact';
}

/** Note du corps d'un astre, en degrés : plus il est gros, plus il sonne grave. */
function degreDuCorps(niveau: Niveau): number {
  return 5 - Math.round(1.2 * (niveau - 1));
}

/** Traduit chaque événement du jeu en notes et en bruits, accordés à ce que joue la musique. */
export function creerEffets(
  atelier: Atelier,
  sorties: SortiesEffets,
  accordA: (instant: number) => Accord,
): Effets {
  const limiteur = creerLimiteurImpacts();
  let derniereFusion = -Infinity;
  let attente: { readonly note: Note; readonly origine: number }[] = [];

  function jouerNotes(notes: readonly Note[], instant: number): void {
    for (const note of notes) {
      if (note.instant < HORIZON) jouerNote(atelier, sorties, note, instant);
      else attente.push({ note, origine: instant });
    }
  }

  function corps(niveau: Niveau, instant: number): number {
    return frequence(hauteur(accordA(instant).gamme, degreDuCorps(niveau)));
  }

  function lacher(niveau: Niveau, instant: number): void {
    const f = corps(niveau, instant);
    souffler(atelier, sorties.souffle, instant, { de: 900, vers: 420, volume: 0.32, montee: 0.025, descente: 0.13 });
    buller(atelier, sorties.choc, instant, f * 1.5, 0.09);
  }

  function heurter(niveau: Niveau, force: number, instant: number): void {
    const admis = limiteur.admettre(instant, borner(force));
    if (!admis) return;
    choquer(atelier, sorties.choc, admis.instant, {
      frequence: corps(niveau, instant) * entre(atelier.hasard, 0.985, 1.015),
      force: 0.9 * admis.force ** 1.3 * (0.5 + 0.05 * niveau),
    });
  }

  function fusionner(niveau: Niveau, chaine: number, demande: number, harmonie: Harmonie): void {
    const instant = Math.max(demande, derniereFusion + ECART_FUSIONS);
    if (instant - demande > 3 * ECART_FUSIONS) return;
    derniereFusion = instant;
    const rang = Math.min(Math.max(1, Math.round(chaine) || 1), CHAINE_MAX);
    const notes = composerFusion(niveau, rang, harmonie);
    const allegee = niveau < GRANDE_FUSION && atelier.voixActives > VOIX_CONFORTABLES;
    jouerNotes(allegee ? notes.filter((note) => note.instrument === 'vibraphone').slice(-2) : notes, instant);
    buller(atelier, sorties.choc, instant, 460 * 0.88 ** (niveau - 2), 0.03 + 0.017 * niveau);
  }

  function percuter(instant: number): void {
    souffler(atelier, sorties.souffle, instant, {
      de: 420,
      vers: 1500,
      volume: 0.3,
      montee: ELANS.meteorite,
      descente: 0.1,
    });
    const choc = instant + ELANS.meteorite;
    choquer(atelier, sorties.choc, choc, { frequence: 92, force: 0.62, papier: 1.3 });
    choquer(atelier, sorties.choc, choc + 0.012, { frequence: 178, force: 0.3 });
    for (let i = 0; i < 5; i++) {
      choquer(atelier, sorties.choc, choc + 0.1 + 0.055 * i + entre(atelier.hasard, 0, 0.03), {
        frequence: entre(atelier.hasard, 240, 420),
        force: 0.07 - 0.01 * i,
      });
    }
  }

  return {
    avancer(instant) {
      attente = attente.filter(({ note, origine }) => {
        if (origine + note.instant > instant + HORIZON) return true;
        jouerNote(atelier, sorties, note, Math.max(origine, instant - note.instant));
        return false;
      });
    },
    abandonner() {
      attente = [];
    },
    jouer(effet, instant) {
      if (atelier.voixActives > (estCourant(effet) ? VOIX_MAX : VOIX_MAX_GRANDS_MOMENTS)) return;
      const harmonie: Harmonie = (retard) => accordA(instant + retard + ANTICIPATION);
      const { basse } = harmonie(0);
      switch (effet.type) {
        case 'lacher':
          return lacher(effet.niveau, instant);
        case 'impact':
          return heurter(effet.niveau, effet.force, instant);
        case 'fusion':
          return fusionner(effet.niveau, effet.chaine, instant, harmonie);
        case 'supernova':
          souffler(atelier, sorties.souffle, instant, {
            de: 260,
            vers: 1500,
            volume: 0.3,
            montee: ELANS.supernova,
            descente: 0.12,
          });
          deflagrer(atelier, sorties.choc, instant + ELANS.supernova, 0.45);
          return jouerNotes(composerSupernova(harmonie, atelier.hasard), instant);
        case 'meteorite':
          return percuter(instant);
        case 'etoile':
          return jouerNotes(composerEtoile(effet.niveau, harmonie), instant);
        case 'onde':
          return onduler(atelier, sorties.souffle, instant, frequence(basse >= 48 ? basse - 12 : basse), 0.27);
        case 'objetGagne':
          craquerAllumette(atelier, sorties.souffle, instant, 0.4);
          return jouerNotes(composerObjetGagne(harmonie), instant);
        case 'choisir':
          return jouerNotes(composerChoix(harmonie), instant);
        case 'annuler':
          return jouerNotes(composerAnnulation(harmonie), instant);
        case 'refus':
          return jouerNotes(composerRefus(harmonie), instant);
        case 'record':
          return jouerNotes(composerRecord(harmonie), instant);
        case 'fin':
          return jouerNotes(composerFin(harmonie), instant);
        case 'bouton':
          return choquer(atelier, sorties.choc, instant, { frequence: 520, force: 0.24, papier: 0.6 });
      }
    },
  };
}
