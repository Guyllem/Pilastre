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
 * Aucune méthode ne lève d'exception. Si le navigateur refuse d'enregistrer, au démarrage ou plus tard,
 * le jeu garde tout en mémoire et `disponible` permet de prévenir le joueur.
 *
 * Un double-clic de trop ouvre le jeu dans deux fenêtres. Une seule « a la main » sur la partie en
 * cours : l'autre ne peut plus l'écraser avec un état ancien.
 */
export class Stockage {
  readonly #session: string;
  readonly #navigateur: Boite | null;
  #boite: Boite;
  #disponible = true;

  constructor(boite: Boite | null, session: string) {
    this.#session = session;
    this.#navigateur = boite;
    this.#boite = boite ?? new BoiteEnMemoire();
    if (!boite || !accepteDEcrire(boite)) this.#passerEnMemoire();
  }

  /** Faux quand rien ne survivra à la fermeture de la fenêtre. */
  get disponible(): boolean {
    return this.#disponible;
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

  /** Enregistre la partie en cours. Rend `false`, sans rien écrire, si une autre fenêtre a la main. */
  ecrirePartie(partie: SauvegardePartie): boolean {
    if (!this.aLaMain) return false;
    this.#ecrire(CLES.partie, partie);
    return true;
  }

  effacerPartie(): void {
    if (this.aLaMain) oublier(this.#boite, CLES.partie);
  }

  lirePalmares(): Palmares {
    return lirePalmares(this.#lire(CLES.palmares));
  }

  ecrirePalmares(palmares: Palmares): void {
    this.#ecrire(CLES.palmares, palmares);
  }

  lireReglages(): Reglages {
    return lireReglages(this.#lire(CLES.reglages));
  }

  ecrireReglages(reglages: Reglages): void {
    this.#ecrire(CLES.reglages, reglages);
  }

  get reglesVues(): boolean {
    return this.#lire(CLES.regles) === true;
  }

  marquerReglesVues(): void {
    this.#ecrire(CLES.regles, true);
  }

  /** Un navigateur plein accepte encore d'effacer : ce qu'il garde disparaît aussi quand le jeu tient en mémoire. */
  toutEffacer(): void {
    for (const cle of Object.values(CLES)) {
      oublier(this.#boite, cle);
      if (this.#navigateur) oublier(this.#navigateur, cle);
    }
  }

  #lire(cle: string): unknown {
    try {
      return JSON.parse(this.#boite.getItem(cle) ?? 'null');
    } catch {
      return null;
    }
  }

  #ecrire(cle: string, valeur: unknown): void {
    const texte = JSON.stringify(valeur);
    try {
      this.#boite.setItem(cle, texte);
    } catch {
      this.#passerEnMemoire();
      this.#boite.setItem(cle, texte);
    }
  }

  /** Le navigateur n'accepte plus rien, souvent faute de place : la suite se joue sur une copie. */
  #passerEnMemoire(): void {
    const copie = new BoiteEnMemoire();
    for (const cle of Object.values(CLES)) {
      const valeur = this.#lire(cle);
      if (valeur !== null) copie.setItem(cle, JSON.stringify(valeur));
    }
    this.#boite = copie;
    this.#disponible = false;
  }
}

function oublier(boite: Boite, cle: string): void {
  try {
    boite.removeItem(cle);
  } catch {
    /* Rien à oublier si le navigateur refuse le stockage. */
  }
}

/** Plus que la plus lourde des parties : un navigateur presque plein accepterait un essai trop court. */
const POIDS_D_ESSAI = 20_000;

function accepteDEcrire(boite: Boite): boolean {
  try {
    boite.setItem(`${PREFIXE}essai`, '1'.repeat(POIDS_D_ESSAI));
    boite.removeItem(`${PREFIXE}essai`);
    return true;
  } catch {
    return false;
  }
}
