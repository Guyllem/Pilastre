import {
  DELAI_DEFAITE,
  DELAI_DEFLAGRATION,
  DELAI_LACHER,
  DUREE_ONDE,
  GRACE_LACHER,
  HAUTEUR,
  LARGEUR,
  PAS,
  Y_LACHER,
} from './constantes.ts';
import type { Evenement } from './evenements.ts';
import { Hasard } from './hasard.ts';
import { Monde, type AstreEnJeu } from './monde.ts';
import {
  NIVEAU_MAX,
  NIVEAU_MAX_LACHABLE,
  POINTS_SUPERNOVA,
  fiche,
  type Niveau,
} from './niveaux.ts';
import { objetARendre, palier, type Objet, type Reserve } from './objets.ts';
import { inertieOnde } from './onde.ts';
import { ASTRE_NEUF, type AstreSauve, type Bilan, type Effondrement, type SauvegardePartie } from './sauvegarde.ts';

/** Vide toléré entre deux astres identiques : à l'écran, ils se touchent déjà. */
const JEU_DE_CONTACT = 0.02;
/** Âge minimal pour fusionner, afin que chaque maillon d'une réaction en chaîne se voie. */
const AGE_DE_FUSION = 0.1;
/** Une fusion prolonge la chaîne si l'un des parents en est né depuis moins longtemps. */
const MEMOIRE_DE_CHAINE = 1;
/** Le temps passé hors limite se résorbe trois fois plus vite qu'il ne s'accumule. */
const REPIT = 3;
/** Distance sous la limite à partir de laquelle la pile est jugée proche. */
const MARGE_PROXIMITE = 1.5;
/** Portée et intensité de l'attirance entre astres identiques pendant l'onde. */
const PORTEE_ATTIRANCE = 2.5;
const ATTIRANCE = 30;
/** Au-delà, l'onglet était figé : on ne rattrape pas le temps perdu. */
const RETARD_MAX = 0.1;

type DonneesAstre = Pick<AstreSauve, 'niveau' | 'x' | 'y'> & Partial<AstreSauve>;

/**
 * Une partie : toutes les règles du jeu, sans affichage ni son.
 *
 * On la pilote par `viser`, `lacher`, les trois objets et `avancer` ; elle répond par son état et
 * par les événements que l'on retire avec `prendreEvenements`.
 */
export class Partie {
  readonly #monde = new Monde();
  readonly #hasard: Hasard;
  #evenements: Evenement[] = [];
  #retard = 0;
  #prochainId: number;
  #score: number;
  #courant: Niveau | null;
  #suivant: Niveau;
  #attente: number;
  #visee: number;
  #objets: Reserve;
  #palier: number;
  #tour: number;
  #onde: number;
  #bilan: Bilan;
  #finie: boolean;
  #effondrements: Effondrement[];

  private constructor(sauvegarde: SauvegardePartie) {
    this.#hasard = new Hasard(sauvegarde.hasard);
    this.#prochainId = sauvegarde.prochainId;
    this.#score = sauvegarde.score;
    this.#courant = sauvegarde.courant;
    this.#suivant = sauvegarde.suivant;
    this.#attente = sauvegarde.attente;
    this.#visee = sauvegarde.visee;
    this.#objets = { ...sauvegarde.objets };
    this.#palier = sauvegarde.palier;
    this.#tour = sauvegarde.tour;
    this.#onde = sauvegarde.onde;
    this.#effondrements = sauvegarde.effondrements.map((effondrement) => ({ ...effondrement }));
    this.#bilan = { ...sauvegarde.bilan };
    this.#finie = sauvegarde.finie;
    this.#monde.reprendre(sauvegarde.astres, sauvegarde.appuis);
  }

  static nouvelle(graine: number): Partie {
    const hasard = new Hasard(graine);
    const courant = tirer(hasard);
    const suivant = tirer(hasard);
    return new Partie({
      version: 1,
      astres: [],
      appuis: [],
      prochainId: 1,
      score: 0,
      courant,
      suivant,
      attente: 0,
      visee: LARGEUR / 2,
      objets: { meteorite: 1, etoile: 1, onde: 1 },
      palier: 0,
      tour: 0,
      onde: 0,
      effondrements: [],
      hasard: hasard.etat,
      bilan: { plusGrand: 1, fusions: 0, lachers: 0, supernovas: 0, objetsUtilises: 0, duree: 0 },
      finie: false,
    });
  }

  static reprendre(sauvegarde: SauvegardePartie): Partie {
    return new Partie(sauvegarde);
  }

  exporter(): SauvegardePartie {
    return {
      version: 1,
      astres: this.astres.map((astre) => astre.exporter()),
      appuis: this.#monde.appuis,
      prochainId: this.#prochainId,
      score: this.#score,
      courant: this.#courant,
      suivant: this.#suivant,
      attente: this.#attente,
      visee: this.visee,
      objets: { ...this.#objets },
      palier: this.#palier,
      tour: this.#tour,
      onde: this.#onde,
      effondrements: this.#effondrements.map((effondrement) => ({ ...effondrement })),
      hasard: this.#hasard.etat,
      bilan: { ...this.#bilan },
      finie: this.#finie,
    };
  }

  get astres(): readonly AstreEnJeu[] {
    return this.#monde.astres;
  }
  get score(): number {
    return this.#score;
  }
  /** Astre tenu par le satellite, ou `null` pendant qu'il va chercher le suivant. */
  get courant(): Niveau | null {
    return this.#courant;
  }
  get suivant(): Niveau {
    return this.#suivant;
  }
  /** Temps, en secondes, avant que le satellite ne tienne l'astre suivant ; 0 quand il en a un en main. */
  get attente(): number {
    return this.#courant === null ? this.#attente : 0;
  }
  get objets(): Readonly<Reserve> {
    return this.#objets;
  }
  get bilan(): Readonly<Bilan> {
    return this.#bilan;
  }
  get finie(): boolean {
    return this.#finie;
  }
  /** Temps restant de l'onde gravitationnelle, 0 au repos. */
  get onde(): number {
    return this.#onde;
  }

  /** Vrai tant qu'une onde secoue la boîte ou qu'une supernova s'apprête à la souffler. */
  get agitee(): boolean {
    return this.#onde > 0 || this.#effondrements.length > 0;
  }

  /** Abscisse visée, tenue entre les parois selon la taille de l'astre en main. */
  get visee(): number {
    const { rayon } = fiche(this.#courant ?? this.#suivant);
    return borner(this.#visee, rayon, LARGEUR - rayon);
  }

  /** Prochain palier de score, celui dont on part, et l'objet qu'il rendra (`null` si les réserves sont pleines). */
  get prochainPalier(): { depart: number; points: number; objet: Objet | null } {
    return {
      depart: this.#palier === 0 ? 0 : palier(this.#palier - 1),
      points: palier(this.#palier),
      objet: objetARendre(this.#objets, this.#tour),
    };
  }

  /** De 0 (rien ne dépasse) à 1 (défaite). */
  get danger(): number {
    const dehors = this.astres.reduce((max, astre) => Math.max(max, astre.dehors), 0);
    return Math.min(1, dehors / DELAI_DEFAITE);
  }

  /** De 0 à 1 selon que le sommet de la pile approche de la limite. */
  get proximite(): number {
    const sommet = this.astres
      .filter((astre) => astre.grace <= 0)
      .reduce((min, astre) => Math.min(min, astre.y - astre.rayon), Infinity);
    return borner(1 - sommet / MARGE_PROXIMITE, 0, 1);
  }

  /** Avancement (0 à 1) entre les deux derniers pas simulés, pour interpoler l'affichage. */
  get fraction(): number {
    return this.#retard / PAS;
  }

  viser(x: number): void {
    this.#visee = borner(x, 0, LARGEUR);
  }

  /** Lâche l'astre tenu. Rend `false` si le satellite est vide ou la partie finie. */
  lacher(): boolean {
    if (this.#finie || this.#courant === null) return false;
    const niveau = this.#courant;
    const x = this.visee;
    const astre = this.#creer({ niveau, x, y: Y_LACHER, grace: GRACE_LACHER });
    this.#courant = null;
    this.#attente = DELAI_LACHER;
    this.#bilan.lachers++;
    this.#evenements.push({ type: 'lacher', id: astre.id, niveau, x });
    return true;
  }

  /** Détruit l'astre choisi. Rend `false`, sans rien consommer, si c'est impossible. */
  utiliserMeteorite(id: number): boolean {
    const cible = this.#monde.trouver(id);
    if (!cible || !this.#depenser('meteorite')) return false;
    const { niveau, x, y } = cible;
    this.#monde.retirer(cible);
    this.#evenements.push({ type: 'meteorite', id, niveau, x, y });
    return true;
  }

  /** Dit si l'étoile filante peut faire évoluer cet astre : le Soleil est déjà au sommet. */
  peutEvoluer(id: number): boolean {
    const cible = this.#monde.trouver(id);
    return cible !== undefined && cible.niveau < NIVEAU_MAX;
  }

  /** Fait passer l'astre choisi au niveau supérieur. Rend `false`, sans rien consommer, si c'est impossible. */
  utiliserEtoile(id: number): boolean {
    const cible = this.#monde.trouver(id);
    if (!cible || !this.peutEvoluer(id) || !this.#depenser('etoile')) return false;
    const { x, y, vx, vy } = cible;
    const niveau = (cible.niveau + 1) as Niveau;
    this.#monde.retirer(cible);
    const astre = this.#creer({ niveau, x, y, vx, vy });
    this.#evenements.push({ type: 'evolution', ancien: id, id: astre.id, niveau, x: astre.x, y: astre.y });
    return true;
  }

  /** Secoue le conteneur. Rend `false`, sans rien consommer, s'il est vide ou déjà secoué. */
  utiliserOnde(): boolean {
    if (this.#onde > 0 || this.astres.length === 0 || !this.#depenser('onde')) return false;
    this.#onde = DUREE_ONDE;
    this.#evenements.push({ type: 'onde' });
    return true;
  }

  /** Fait avancer la partie de `dt` secondes, par pas fixes. */
  avancer(dt: number): void {
    if (this.#finie) return;
    this.#retard += Math.min(dt, RETARD_MAX);
    while (this.#retard >= PAS && !this.#finie) {
      this.#retard -= PAS;
      this.#avancerDUnPas();
    }
  }

  /** Rend les événements survenus depuis le dernier appel, et les oublie. */
  prendreEvenements(): Evenement[] {
    const evenements = this.#evenements;
    this.#evenements = [];
    return evenements;
  }

  #avancerDUnPas(): void {
    this.#bilan.duree += PAS;
    this.#preparerLAstreSuivant();
    if (this.#onde > 0) this.#secouer();
    for (const choc of this.#monde.avancer(PAS)) {
      this.#evenements.push({
        type: 'impact',
        id: choc.astre.id,
        autre: choc.autre?.id ?? null,
        niveau: choc.astre.niveau,
        force: choc.force,
        x: choc.x,
        y: choc.y,
      });
    }
    this.#fusionner();
    this.#deflagrer();
    this.#surveillerLaLimite();
  }

  #preparerLAstreSuivant(): void {
    if (this.#courant !== null) return;
    this.#attente = Math.max(0, this.#attente - PAS);
    if (this.#attente > 0) return;
    this.#courant = this.#suivant;
    this.#suivant = tirer(this.#hasard);
    this.#evenements.push({ type: 'pret', niveau: this.#courant });
  }

  #secouer(): void {
    const { x, y } = inertieOnde(DUREE_ONDE - this.#onde);
    const astres = this.astres;
    for (const astre of astres) astre.accelerer(x, y);
    for (const [a, b] of pairesIdentiques(astres)) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const vide = distance - a.rayon - b.rayon;
      if (vide >= PORTEE_ATTIRANCE || distance === 0) continue;
      const force = (ATTIRANCE * (1 - Math.max(0, vide) / PORTEE_ATTIRANCE)) / distance;
      a.accelerer(dx * force, dy * force);
      b.accelerer(-dx * force, -dy * force);
    }
    this.#onde = Math.max(0, this.#onde - PAS);
  }

  /**
   * Unit les paires identiques en contact, chaque astre une seule fois par pas.
   *
   * Un astre trop jeune ne fusionne pas encore, mais la paire est promise : même si la physique les
   * écarte entre-temps, deux astres identiques qui se sont touchés fusionnent toujours.
   */
  #fusionner(): void {
    const consommes = new Set<AstreEnJeu>();
    for (const [a, b] of pairesIdentiques(this.astres)) {
      if (consommes.has(a) || consommes.has(b)) continue;
      if (!seTouchent(a, b) && a.promis !== b.id && b.promis !== a.id) continue;
      if (a.age < AGE_DE_FUSION || b.age < AGE_DE_FUSION) {
        this.#promettre(a, b);
        continue;
      }
      consommes.add(a).add(b);
      this.#unir(a, b);
    }
  }

  /** Promet une fusion à venir. Une promesse faite à un astre disparu depuis ne compte plus. */
  #promettre(a: AstreEnJeu, b: AstreEnJeu): void {
    for (const [astre, autre] of [[a, b], [b, a]] as const) {
      if (astre.promis === null || !this.#monde.trouver(astre.promis)) astre.promis = autre.id;
    }
  }

  #unir(a: AstreEnJeu, b: AstreEnJeu): void {
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    const parents = [a.id, b.id] as const;
    const mouvement = { vx: (a.vx + b.vx) / 2, vy: (a.vy + b.vy) / 2 };
    const chaine = 1 + Math.max(maillon(a), maillon(b));
    this.#monde.retirer(a);
    this.#monde.retirer(b);
    this.#bilan.fusions++;

    if (a.niveau === NIVEAU_MAX) {
      this.#bilan.supernovas++;
      this.#effondrements.push({ x, y, reste: DELAI_DEFLAGRATION });
      this.#evenements.push({ type: 'supernova', parents, x, y, points: POINTS_SUPERNOVA });
      this.#marquer(POINTS_SUPERNOVA);
      return;
    }

    const niveau = (a.niveau + 1) as Niveau;
    const { points, rayon } = fiche(niveau);
    this.#souffler(x, y, rayon + 0.5, 1 + niveau * 0.22);
    const astre = this.#creer({
      niveau,
      x,
      y,
      vx: mouvement.vx,
      vy: mouvement.vy - 1 - niveau * 0.1,
      chaine,
    });
    this.#evenements.push({ type: 'fusion', id: astre.id, parents, niveau, x, y, points, chaine });
    this.#marquer(points);
  }

  /** Fait exploser les supernovas arrivées au bout de leur effondrement. */
  #deflagrer(): void {
    for (const nova of this.#effondrements) {
      nova.reste -= PAS;
      if (nova.reste > 0) continue;
      const { x, y } = nova;
      this.#souffler(x, y, fiche(NIVEAU_MAX).rayon * 2, 12);
      this.#evenements.push({ type: 'deflagration', x, y });
    }
    this.#effondrements = this.#effondrements.filter(({ reste }) => reste > 0);
  }

  /** Repousse les voisins d'une fusion : c'est le « rebond » que l'on ressent. */
  #souffler(x: number, y: number, portee: number, vitesse: number): void {
    for (const astre of this.astres) {
      const dx = astre.x - x;
      const dy = astre.y - y;
      const distance = Math.hypot(dx, dy);
      const vide = distance - astre.rayon;
      if (vide >= portee || distance === 0) continue;
      const force = (vitesse * (1 - Math.max(0, vide) / portee)) / distance;
      astre.pousser(dx * force, dy * force);
    }
  }

  #surveillerLaLimite(): void {
    for (const astre of this.astres) {
      if (astre.grace > 0) {
        astre.grace = Math.max(0, astre.grace - PAS);
        continue;
      }
      if (this.#onde > 0) continue;
      const depasse = astre.y - astre.rayon < 0;
      astre.dehors = Math.max(0, astre.dehors + (depasse ? PAS : -REPIT * PAS));
      if (astre.dehors >= DELAI_DEFAITE) {
        this.#finie = true;
        this.#evenements.push({ type: 'fin', id: astre.id, x: astre.x, y: astre.y });
        return;
      }
    }
  }

  /** Fait apparaître un astre. S'il naît contre un jumeau, leur fusion est promise : un voisin peut les écarter aussitôt. */
  #creer(donnees: DonneesAstre): AstreEnJeu {
    const { rayon } = fiche(donnees.niveau);
    this.#bilan.plusGrand = Math.max(this.#bilan.plusGrand, donnees.niveau) as Niveau;
    const astre = this.#monde.ajouter({
      ...ASTRE_NEUF,
      id: this.#prochainId++,
      ...donnees,
      x: borner(donnees.x, rayon, LARGEUR - rayon),
      y: Math.min(donnees.y, HAUTEUR - rayon),
    });
    for (const autre of this.astres) {
      if (autre !== astre && autre.niveau === astre.niveau && seTouchent(autre, astre)) this.#promettre(autre, astre);
    }
    return astre;
  }

  #depenser(objet: Objet): boolean {
    if (this.#finie || this.#objets[objet] <= 0) return false;
    this.#objets[objet]--;
    this.#bilan.objetsUtilises++;
    return true;
  }

  /** Ajoute des points et rend un objet par palier franchi. */
  #marquer(points: number): void {
    this.#score += points;
    while (this.#score >= palier(this.#palier)) {
      this.#palier++;
      const objet = objetARendre(this.#objets, this.#tour);
      if (!objet) continue;
      this.#objets[objet]++;
      this.#tour++;
      this.#evenements.push({ type: 'objetGagne', objet });
    }
  }
}

function tirer(hasard: Hasard): Niveau {
  return (1 + hasard.entier(NIVEAU_MAX_LACHABLE)) as Niveau;
}

function borner(valeur: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valeur));
}

function seTouchent(a: AstreEnJeu, b: AstreEnJeu): boolean {
  return Math.hypot(b.x - a.x, b.y - a.y) <= a.rayon + b.rayon + JEU_DE_CONTACT;
}

/** Rang de chaîne qu'un parent transmet, 0 si sa propre naissance est trop ancienne. */
function maillon(astre: AstreEnJeu): number {
  return astre.age < MEMOIRE_DE_CHAINE ? astre.chaine : 0;
}

/** Toutes les paires d'astres de même niveau, dans l'ordre d'arrivée. */
function* pairesIdentiques(astres: readonly AstreEnJeu[]): Generator<[AstreEnJeu, AstreEnJeu]> {
  for (let i = 0; i < astres.length; i++) {
    for (let j = i + 1; j < astres.length; j++) {
      if (astres[i]!.niveau === astres[j]!.niveau) yield [astres[i]!, astres[j]!];
    }
  }
}
