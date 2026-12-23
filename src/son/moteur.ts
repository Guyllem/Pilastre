import { Hasard } from '../jeu/hasard.ts';
import type { EffetSonore, MoteurSon } from './contrat.ts';
import { RIDEAU } from './mixage.ts';
import { creerOrchestre, type Orchestre, type Volumes } from './orchestre.ts';

export interface OptionsMoteurSon {
  /** Fabrique du contexte, remplacée dans les tests. */
  creerContexte?: () => AudioContext;
}

/** Intervalle entre deux tranches de musique, en millisecondes. */
const CADENCE = 80;

/** Un effet demandé pendant que le contexte démarre sonne encore s'il démarre dans ce délai (ms). */
const PATIENCE = 300;

/** Fréquence d'échantillonnage pour laquelle les niveaux ont été mesurés, quelle que soit la carte son. */
const ECHANTILLONNAGE = 48000;

/** Le contexte de jeu. Avant tout geste du joueur, Chrome le bloquerait en s'en plaignant dans la console. */
function creerContexteReel(): AudioContext {
  if (navigator.userActivation?.hasBeenActive === false) throw new Error("Le joueur n'a encore rien touché.");
  return new AudioContext({ latencyHint: 'interactive', sampleRate: ECHANTILLONNAGE });
}

/**
 * Le moteur sonore du jeu.
 *
 * Il ne crée rien avant le premier geste du joueur et ne lève jamais d'exception : sans audio, le jeu
 * continue en silence.
 */
export function creerMoteurSon(options: OptionsMoteurSon = {}): MoteurSon {
  const creerContexte = options.creerContexte ?? creerContexteReel;
  const volumes: Volumes = { musique: 1, effets: 1 };
  let tension = 0;
  let contexte: AudioContext | null = null;
  let orchestre: Orchestre | null = null;
  let actif = false;
  let fige = false;
  let minuteur: ReturnType<typeof setInterval> | undefined;
  let enAttente: { effet: EffetSonore; demandeA: number } | null = null;

  function enMarche(): boolean {
    return actif && contexte?.state === 'running';
  }

  /** Accorde le minuteur et le rideau à l'état réel du contexte. */
  function suivreContexte(): void {
    clearInterval(minuteur);
    minuteur = undefined;
    if (!enMarche() || !orchestre) return;
    orchestre.ouvrirRideau();
    orchestre.avancer();
    minuteur = setInterval(() => orchestre?.avancer(), CADENCE);
    if (enAttente && Date.now() - enAttente.demandeA < PATIENCE) orchestre.jouer(enAttente.effet);
    enAttente = null;
  }

  function installer(): void {
    const nouveau = creerContexte();
    const hasard = new Hasard(Math.floor(Math.random() * 2 ** 32));
    const nouvelOrchestre = creerOrchestre(nouveau, { maintenant: () => nouveau.currentTime }, hasard, volumes);
    nouvelOrchestre.tension(tension);
    nouveau.onstatechange = suivreContexte;
    contexte = nouveau;
    orchestre = nouvelOrchestre;
  }

  /** Relance le contexte, même s'il paraît encore en marche : une suspension est peut-être en route. */
  function relancer(): void {
    actif = true;
    suivreContexte();
    contexte?.resume().catch(() => undefined);
  }

  function reveiller(): void {
    if (fige || enMarche()) return;
    try {
      if (!contexte || contexte.state === 'closed') installer();
    } catch {
      contexte = null;
      orchestre = null;
    }
    relancer();
  }

  function suspendre(): void {
    if (!actif) return;
    actif = false;
    suivreContexte();
    orchestre?.fermerRideau();
    setTimeout(() => {
      if (!actif) contexte?.suspend().catch(() => undefined);
    }, RIDEAU * 1000 + 10);
  }

  return {
    reveiller,
    suspendre,
    reprendre() {
      if (contexte && !fige && !enMarche()) relancer();
    },
    figer() {
      fige = true;
      suspendre();
    },
    degeler(suite) {
      if (!fige) return;
      fige = false;
      if (!suite) orchestre?.oublier();
      reveiller();
    },
    reglerMusique(volume) {
      volumes.musique = volume;
      orchestre?.reglerMusique(volume);
    },
    reglerEffets(volume) {
      volumes.effets = volume;
      orchestre?.reglerEffets(volume);
    },
    jouer(effet) {
      if (enMarche()) orchestre?.jouer(effet);
      else if (actif) enAttente = { effet, demandeA: Date.now() };
    },
    tension(valeur) {
      tension = valeur;
      orchestre?.tension(valeur);
    },
  };
}
