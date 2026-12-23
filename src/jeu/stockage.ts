import { lirePalmares, type Palmares } from './palmares.ts';
import { lireReglages, type Reglages } from './reglages.ts';
import { lireSauvegarde, type SauvegardePartie } from './sauvegarde.ts';

const PREFIXE = 'pilastre.';
const CLES = {
  partie: `${PREFIXE}partie`,
  palmares: `${PREFIXE}palmares`,
  reglages: `${PREFIXE}reglages`,
  regles: `${PREFIXE}regles-vues`,
  main: `${PREFIXE}main`,
} as const;

/** La part de `localStorage` dont le jeu a besoin. */
export type Boite = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Toutes les données du jeu, gardées dans le navigateur.
 *
 * Aucune méthode ne lève d'exception : sans stockage, le jeu reste jouable et `disponible` permet
 * de prévenir le joueur.
 *
 * Un double-clic de trop ouvre le jeu dans deux fenêtres. Une seule « a la main » sur la partie en
 * cours : l'autre ne peut plus l'écraser avec un état ancien.
 */
export class Stockage {
  readonly disponible: boolean;
  readonly #boite: Boite | null;
  readonly #session: string;

  constructor(boite: Boite | null, session: string) {
    this.#boite = boite;
    this.#session = session;
    this.disponible = this.#ecrire(`${PREFIXE}essai`, 1);
    this.#oublier(`${PREFIXE}essai`);
  }

  get aLaMain(): boolean {
    return this.#lire(CLES.main) === this.#session;
  }

  prendreLaMain(): void {
    this.#ecrire(CLES.main, this.#session);
  }

  lirePartie(): SauvegardePartie | null {
    const partie = lireSauvegarde(this.#lire(CLES.partie));
    return partie?.finie ? null : partie;
  }

  /** Enregistre la partie en cours. Rend `false` si une autre fenêtre a la main, ou sans stockage. */
  ecrirePartie(partie: SauvegardePartie): boolean {
    return this.aLaMain && this.#ecrire(CLES.partie, partie);
  }

  effacerPartie(): void {
    if (this.aLaMain) this.#oublier(CLES.partie);
  }

  lirePalmares(): Palmares {
    return lirePalmares(this.#lire(CLES.palmares));
  }

  ecrirePalmares(palmares: Palmares): boolean {
    return this.#ecrire(CLES.palmares, palmares);
  }

  lireReglages(): Reglages {
    return lireReglages(this.#lire(CLES.reglages));
  }

  ecrireReglages(reglages: Reglages): boolean {
    return this.#ecrire(CLES.reglages, reglages);
  }

  get reglesVues(): boolean {
    return this.#lire(CLES.regles) === true;
  }

  marquerReglesVues(): void {
    this.#ecrire(CLES.regles, true);
  }

  toutEffacer(): void {
    for (const cle of Object.values(CLES)) this.#oublier(cle);
  }

  #lire(cle: string): unknown {
    try {
      return JSON.parse(this.#boite?.getItem(cle) ?? 'null');
    } catch {
      return null;
    }
  }

  #ecrire(cle: string, valeur: unknown): boolean {
    try {
      this.#boite?.setItem(cle, JSON.stringify(valeur));
      return this.#boite !== null;
    } catch {
      return false;
    }
  }

  #oublier(cle: string): void {
    try {
      this.#boite?.removeItem(cle);
    } catch {
      /* Rien à oublier si le navigateur refuse le stockage. */
    }
  }
}
