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

/** Remplace `localStorage` quand le navigateur le refuse : tout tient tant que la fenêtre est ouverte. */
export class BoiteEnMemoire implements Boite {
  readonly contenu = new Map<string, string>();

  getItem(cle: string): string | null {
    return this.contenu.get(cle) ?? null;
  }

  setItem(cle: string, valeur: string): void {
    this.contenu.set(cle, valeur);
  }

  removeItem(cle: string): void {
    this.contenu.delete(cle);
  }
}

/**
 * Toutes les données du jeu, gardées dans le navigateur.
 *
 * Aucune méthode ne lève d'exception. Si le navigateur refuse d'enregistrer, le jeu garde tout en
 * mémoire et `disponible` permet de prévenir le joueur.
 *
 * Un double-clic de trop ouvre le jeu dans deux fenêtres. Une seule « a la main » sur la partie en
 * cours : l'autre ne peut plus l'écraser avec un état ancien.
 */
export class Stockage {
  readonly disponible: boolean;
  readonly #boite: Boite;
  readonly #session: string;

  constructor(boite: Boite | null, session: string) {
    this.#session = session;
    this.disponible = boite !== null && accepteDEcrire(boite);
    this.#boite = this.disponible ? boite! : new BoiteEnMemoire();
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

  /** Enregistre la partie en cours. Rend `false` si une autre fenêtre a la main, ou si le navigateur refuse. */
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
      return JSON.parse(this.#boite.getItem(cle) ?? 'null');
    } catch {
      return null;
    }
  }

  #ecrire(cle: string, valeur: unknown): boolean {
    try {
      this.#boite.setItem(cle, JSON.stringify(valeur));
      return true;
    } catch {
      return false;
    }
  }

  #oublier(cle: string): void {
    try {
      this.#boite.removeItem(cle);
    } catch {
      /* Rien à oublier si le navigateur refuse le stockage. */
    }
  }
}

function accepteDEcrire(boite: Boite): boolean {
  try {
    boite.setItem(`${PREFIXE}essai`, '1');
    boite.removeItem(`${PREFIXE}essai`);
    return true;
  } catch {
    return false;
  }
}
