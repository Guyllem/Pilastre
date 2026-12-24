import type { Hasard } from '../jeu/hasard.ts';
import { creerAtelier } from './atelier.ts';
import { battre } from './bruitages.ts';
import type { EffetSonore } from './contrat.ts';
import { borner, gainPerceptif, lisserTension } from './dynamique.ts';
import { creerEffets } from './effets.ts';
import { ACCORD_DE_REPOS, frequence, type Accord } from './harmonie.ts';
import { jouerNote } from './instruments.ts';
import { creerMixage } from './mixage.ts';
import { creerMusique } from './musique.ts';
import { creerPouls } from './pouls.ts';

/** L'heure du son, en secondes : celle du contexte en jeu, celle du rendu hors ligne pour les mesures. */
export interface Horloge {
  maintenant(): number;
}

/** Volumes des deux curseurs, de 0 à 1. */
export interface Volumes {
  musique: number;
  effets: number;
}

/** Tout ce qui sonne, branché sur un contexte en direct ou hors ligne et réglé sur une horloge. */
export interface Orchestre {
  reglerMusique(volume: number): void;
  reglerEffets(volume: number): void;
  tension(valeur: number): void;
  jouer(effet: EffetSonore): void;
  /** Programme ce qui doit sonner bientôt ; à appeler plusieurs fois par seconde. */
  avancer(): void;
  /** Fait taire tout ce qui sonne et la suite des effets en cours. La musique reprend à sa prochaine note. */
  oublier(): void;
  ouvrirRideau(): void;
  fermerRideau(): void;
}

/** Avance prise sur l'horloge, pour qu'aucune attaque ne soit rognée. */
const MARGE = 0.01;

/** Les grands moments effacent la musique : part restante, et durée en secondes. */
const EFFACEMENTS: Partial<Record<EffetSonore['type'], readonly [reste: number, duree: number]>> = {
  supernova: [0.12, 4.2],
  record: [0.3, 2.4],
  fin: [0.1, 5],
  onde: [0.5, 1.4],
};

export function creerOrchestre(
  ctx: BaseAudioContext,
  horloge: Horloge,
  hasard: Hasard,
  volumes: Volumes,
): Orchestre {
  const atelier = creerAtelier(ctx, hasard);
  const gains = { musique: gainPerceptif(volumes.musique), effets: gainPerceptif(volumes.effets) };
  const mixage = creerMixage(ctx, gains);
  let musiqueAudible = gains.musique > 0;
  let effetsAudibles = gains.effets > 0;
  let tensionDuJeu = 0;
  let tensionEntendue = 0;
  let dernierPas = horloge.maintenant();

  const musique = creerMusique((note, debut) => jouerNote(atelier, mixage.musique, note, debut), hasard);
  const accordA = (instant: number): Accord => (musiqueAudible ? musique.accordA(instant) : ACCORD_DE_REPOS);
  const effets = creerEffets(atelier, mixage.effets, accordA);
  const pouls = creerPouls((instant, force) => {
    const { basse } = accordA(instant);
    battre(atelier, mixage.effets.choc, instant, frequence(basse >= 50 ? basse - 12 : basse), 0.17 * force);
  });

  return {
    reglerMusique(volume) {
      const gain = gainPerceptif(volume);
      musiqueAudible = gain > 0;
      mixage.reglerMusique(gain, horloge.maintenant());
    },
    reglerEffets(volume) {
      const gain = gainPerceptif(volume);
      effetsAudibles = gain > 0;
      if (!effetsAudibles) effets.abandonner();
      mixage.reglerEffets(gain, horloge.maintenant());
    },
    tension(valeur) {
      tensionDuJeu = borner(valeur);
    },
    jouer(effet) {
      if (effet.type === 'fin') tensionDuJeu = 0;
      if (!effetsAudibles) return;
      const instant = horloge.maintenant() + MARGE;
      const effacement = EFFACEMENTS[effet.type];
      if (effacement) mixage.effacerMusique(effacement[0], instant, effacement[1]);
      effets.jouer(effet, instant);
    },
    avancer() {
      const instant = horloge.maintenant();
      tensionEntendue = lisserTension(tensionEntendue, tensionDuJeu, instant - dernierPas);
      dernierPas = instant;
      mixage.voiler(tensionEntendue, instant);
      if (musiqueAudible) musique.avancer(instant, tensionEntendue);
      if (effetsAudibles) {
        effets.avancer(instant);
        pouls.avancer(instant, tensionEntendue);
      }
    },
    oublier() {
      effets.abandonner();
      for (const voix of atelier.voix) voix.taire();
    },
    ouvrirRideau: () => mixage.ouvrir(horloge.maintenant()),
    fermerRideau: () => mixage.fermer(horloge.maintenant()),
  };
}
