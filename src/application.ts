import { cibleInitiale, cibleVoisine, type Direction } from './jeu/ciblage.ts';
import type { Evenement } from './jeu/evenements.ts';
import type { Niveau } from './jeu/niveaux.ts';
import { OBJETS, type Objet } from './jeu/objets.ts';
import { ecartAuRecord, inscrire, record } from './jeu/palmares.ts';
import { Partie } from './jeu/partie.ts';
import type { Reglages } from './jeu/reglages.ts';
import { Stockage } from './jeu/stockage.ts';
import { dessin } from './rendu/astres/index.ts';
import { imprimerLeCiel } from './rendu/ciel.ts';
import { densite } from './rendu/densite.ts';
import { mouvement } from './rendu/mouvement.ts';
import { SceneAccueil } from './rendu/scene-accueil.ts';
import { ScenePartie, type Visee } from './rendu/scene-partie.ts';
import { ELANS } from './son/contrat.ts';
import { creerMoteurSon } from './son/moteur.ts';
import { ouvrirDialogue } from './ui/dialogue.ts';
import { EcranAccueil } from './ui/ecrans/accueil.ts';
import { EcranFin } from './ui/ecrans/fin.ts';
import { EcranPartie, TEXTES_DES_OBJETS } from './ui/ecrans/partie.ts';
import { ContenuDesRegles } from './ui/ecrans/regles.ts';
import { contenuDesReglages } from './ui/ecrans/reglages.ts';
import { EcranScores } from './ui/ecrans/scores.ts';
import { ignorerLesGestesDeTrop } from './ui/gestes.ts';
import { RIEN_NE_S_ENREGISTRE, accorder } from './ui/texte.ts';

type NomDEcran = 'accueil' | 'partie' | 'scores';

/** Objet en cours d'utilisation : le temps du jeu est figé tant qu'il n'a pas touché sa cible. */
type Utilisation =
  | { objet: Visee; phase: 'visee' }
  | { objet: Visee; phase: 'lancer'; cible: number; reste: number };

/** Question posée avant un geste sans retour. */
interface Confirmation {
  titre: string;
  texte: string;
  oui: string;
  non: string;
  genre: 'principal' | 'danger';
  action: () => void;
  /** Appelé si le joueur se ravise. */
  renoncer?: () => void;
}

const INTERVALLE_DE_SAUVEGARDE = 1;
const MEMOIRE_DU_CLIC = 0.3;

/** Temps, en millisecondes, sans toucher au curseur des effets avant d'en faire entendre un aperçu. */
const DELAI_D_APERCU = 150;

/** Un second appui aussi proche du premier, en millisecondes et en pixels, n'est que la fin d'un double-clic. */
const DOUBLE_CLIC = { delai: 500, distance: 24 };

const VITESSE_CLAVIER_MIN = 4.5;
const VITESSE_CLAVIER_MAX = 13;

const FLECHES: Record<string, Direction> = {
  ArrowLeft: 'gauche',
  ArrowRight: 'droite',
  ArrowUp: 'haut',
  ArrowDown: 'bas',
  KeyA: 'gauche',
  KeyD: 'droite',
  KeyW: 'haut',
  KeyS: 'bas',
};

const TOUCHES_DES_OBJETS: Record<string, Objet> = Object.fromEntries(
  OBJETS.flatMap((objet, i) => [
    [`Digit${i + 1}`, objet],
    [`Numpad${i + 1}`, objet],
  ]),
);

/**
 * Le chef d'orchestre : il relie la partie, les écrans, le rendu, le son et la sauvegarde.
 *
 * Il ne contient aucune règle du jeu ; elles vivent toutes dans `Partie`.
 */
export class Application {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #racine: HTMLElement;
  readonly #stockage = new Stockage(ouvrirLeStockage(), crypto.randomUUID());
  readonly #son = creerMoteurSon();
  readonly #mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)');
  readonly #sceneAccueil = new SceneAccueil(dessin);
  readonly #scenePartie = new ScenePartie(dessin);
  readonly #accueil: EcranAccueil;
  readonly #jeu: EcranPartie;
  readonly #fin: EcranFin;
  readonly #scores: EcranScores;

  #reglages: Reglages = this.#stockage.lireReglages();
  #ecran: NomDEcran = 'accueil';
  #partie: Partie | null = null;
  #recordAvant = 0;
  #recordAnnonce = false;
  /** Dialogues ouverts, du plus ancien au plus récent ; chacun sait se refermer. */
  #dialogues: (() => void)[] = [];
  #regles: ContenuDesRegles | null = null;
  #utilisation: Utilisation | null = null;
  /** Vrai quand la cible est l'astre sous la souris, faux quand les flèches l'ont choisie. */
  #cibleAuPointeur = false;
  #clicEnAttente = 0;
  #clicSurUnBouton: { instant: number; x: number; y: number } | null = null;
  #avantSauvegarde = INTERVALLE_DE_SAUVEGARDE;
  #avantFin: number | null = null;
  #derniereDate: number | null = null;
  #touches = new Set<Direction>();
  #elanClavier = 0;
  #pointeur: { x: number; y: number } | null = null;
  #instant = 0;
  #dispossede = false;
  /** Vrai quand le joueur sait déjà que rien ne s'enregistre : au départ, c'est l'accueil qui le lui dit. */
  #averti = !this.#stockage.disponible;
  #apercu: ReturnType<typeof setTimeout> | undefined;

  constructor(canvas: HTMLCanvasElement, racine: HTMLElement) {
    this.#canvas = canvas;
    this.#ctx = canvas.getContext('2d')!;
    this.#racine = racine;
    this.#accueil = new EcranAccueil(dessin, {
      reprendre: () => this.#reprendre(),
      nouvelle: () => this.#demanderUneNouvellePartie(),
      scores: () => this.#montrerLesScores(),
      regles: () => this.#ouvrirLesRegles(),
      reglages: () => this.#ouvrirLesReglages(),
    });
    this.#jeu = new EcranPartie(dessin, {
      pause: () => this.#ouvrirLaPause(),
      objet: (objet) => this.#choisirUnObjet(objet),
      annuler: () => this.#annulerLaVisee(),
    });
    this.#fin = new EcranFin(dessin, {
      rejouer: () => this.#demanderUneNouvellePartie(),
      accueil: () => this.#allerALAccueil(),
      scores: () => this.#montrerLesScores(),
    });
    this.#scores = new EcranScores(dessin, {
      retour: () => this.#allerALAccueil(),
      jouer: () => this.#demanderUneNouvellePartie(),
    });
    this.#jeu.element.append(this.#fin.element);
    racine.append(this.#accueil.element, this.#jeu.element, this.#scores.element);
  }

  demarrer(): void {
    document.body.style.backgroundImage = `url(${imprimerLeCiel()})`;
    this.#appliquerLesReglages();
    this.#ecouter();
    this.#afficher('accueil');
    this.#sceneAccueil.empiler(!this.#animationsReduites);
    requestAnimationFrame((instant) => {
      this.#instant = instant;
      this.#battre(instant);
    });
  }

  get #animationsReduites(): boolean {
    return this.#reglages.animationsReduites ?? this.#mouvementReduit.matches;
  }

  /** Vrai quand le joueur a la main : ni dialogue ouvert, ni partie finie. */
  get #joue(): boolean {
    return this.#ecran === 'partie' && this.#dialogues.length === 0 && this.#partie !== null && !this.#partie.finie;
  }

  /** Vrai quand un objet arrête le temps du jeu. Pendant une visée, on laisse d'abord la boîte se calmer. */
  #figee(partie: Partie): boolean {
    if (!this.#utilisation) return false;
    return this.#utilisation.phase === 'lancer' || !partie.agitee;
  }

  /* ---------- Boucle ---------- */

  readonly #battre = (instant: number): void => {
    requestAnimationFrame(this.#battre);
    const dt = Math.min(0.1, Math.max(0, (instant - this.#instant) / 1000));
    this.#instant = instant;
    this.#avancer(dt);
    this.#dessiner();
  };

  #avancer(dt: number): void {
    this.#regles?.avancer(dt);
    this.#son.tension(this.#joue ? this.#partie!.danger : 0);
    if (this.#ecran === 'accueil') {
      this.#sceneAccueil.avancer(dt);
      this.#accueil.avancer(dt, this.#pointeur);
      this.#accueil.nommer(this.#sceneAccueil.survole);
      return;
    }
    if (this.#ecran === 'scores') {
      this.#scores.avancer(dt);
      return;
    }
    const partie = this.#partie;
    if (!partie) return;
    if (this.#joue) {
      if (this.#figee(partie)) this.#avancerLUtilisation(dt, partie);
      else this.#avancerLaPartie(dt, partie);
    }
    const dtHorsPause = this.#dialogues.length > 0 ? 0 : dt;
    this.#jeu.avancer(dtHorsPause);
    this.#fin.avancer(dt);
    this.#placerLaPartie();
    /* Une boîte calme n'a plus rien à retenir : ce qui suivait la partie peut s'achever. */
    const retenue = this.#figee(partie) && partie.agitee;
    this.#scenePartie.avancer(dtHorsPause, retenue ? 0 : dtHorsPause);
    if (this.#avantFin !== null) {
      this.#avantFin -= dt;
      if (this.#avantFin <= 0) this.#montrerLaFin(partie);
    }
  }

  #avancerLaPartie(dt: number, partie: Partie): void {
    this.#viserAuClavier(dt, partie);
    if (this.#clicEnAttente > 0) {
      this.#clicEnAttente -= dt;
      if (partie.courant !== null) this.#lacher();
    }
    partie.avancer(dt);
    this.#traiter(partie);
    if (partie.finie) return;
    this.#recalerLaCible(partie);
    this.#avantSauvegarde -= dt;
    if (this.#avantSauvegarde <= 0) this.#enregistrer();
  }

  /** Pendant une visée, garde une cible juste tant que la boîte bouge : les astres passent sous la souris, ou fusionnent. */
  #recalerLaCible(partie: Partie): void {
    if (this.#utilisation?.phase !== 'visee') return;
    const scene = this.#scenePartie;
    if (this.#pointeur && this.#cibleAuPointeur) scene.cible = scene.astreSous(this.#pointeur.x, this.#pointeur.y);
    else if (!partie.astres.some(({ id }) => id === scene.cible)) scene.cible = cibleInitiale(partie.astres);
  }

  #dessiner(): void {
    const { width, height } = this.#canvas;
    const dpr = densite();
    this.#ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.#ctx.clearRect(0, 0, width, height);
    this.#ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.#ecran === 'accueil') this.#sceneAccueil.dessiner(this.#ctx);
    if (this.#ecran === 'partie') this.#scenePartie.dessiner(this.#ctx);
  }

  /** Fait suivre les événements de la partie au rendu, au son, aux panneaux et à la sauvegarde. */
  #traiter(partie: Partie): void {
    const evenements = partie.prendreEvenements();
    if (evenements.length === 0) return;
    this.#scenePartie.reagir(evenements);
    for (const evenement of evenements) this.#faireEntendre(evenement);
    this.#jeu.rafraichir(partie, this.#recordAvant);
    this.#guetterLeRecord(partie);
    if (partie.finie) this.#terminer(partie);
    else if (evenements.some(({ type }) => type !== 'impact' && type !== 'pret')) this.#enregistrer();
  }

  #faireEntendre(evenement: Evenement): void {
    switch (evenement.type) {
      case 'lacher':
        this.#son.jouer({ type: 'lacher', niveau: evenement.niveau });
        break;
      case 'impact':
        this.#son.jouer({ type: 'impact', niveau: evenement.niveau, force: evenement.force });
        break;
      case 'fusion':
        this.#son.jouer({ type: 'fusion', niveau: evenement.niveau, chaine: evenement.chaine });
        break;
      case 'supernova':
        this.#son.jouer({ type: 'supernova' });
        this.#jeu.annoncer('Supernova !');
        break;
      case 'onde':
        this.#son.jouer({ type: 'onde' });
        break;
      case 'objetGagne':
        this.#son.jouer({ type: 'objetGagne' });
        this.#jeu.signaler(evenement.objet, 'gagne');
        this.#jeu.annoncer(`Tu gagnes ${TEXTES_DES_OBJETS[evenement.objet].article}`);
        break;
      case 'fin':
        this.#son.jouer({ type: 'fin' });
        break;
      case 'pret':
      case 'meteorite':
      case 'evolution':
      case 'deflagration':
        break;
    }
  }

  #guetterLeRecord(partie: Partie): void {
    if (this.#recordAnnonce || this.#recordAvant === 0 || partie.score <= this.#recordAvant) return;
    this.#recordAnnonce = true;
    this.#son.jouer({ type: 'record' });
    this.#jeu.annoncer('Nouveau record !');
  }

  /* ---------- Déroulement ---------- */

  #reprendre(): void {
    const sauvegarde = this.#stockage.lirePartie();
    if (!sauvegarde) {
      this.#commencer();
      return;
    }
    this.#jouerCettePartie(Partie.reprendre(sauvegarde));
  }

  #commencer(): void {
    this.#jouerCettePartie(Partie.nouvelle(crypto.getRandomValues(new Uint32Array(1))[0]!));
    if (!this.#stockage.reglesVues) {
      this.#ouvrirLesRegles('C’est parti');
      this.#stockage.marquerReglesVues();
    }
  }

  #jouerCettePartie(partie: Partie): void {
    this.#stockage.prendreLaMain();
    this.#dispossede = false;
    this.#partie = partie;
    this.#recordAvant = record(this.#stockage.lirePalmares());
    this.#recordAnnonce = partie.score > this.#recordAvant;
    this.#utilisation = null;
    this.#avantFin = null;
    this.#clicEnAttente = 0;
    this.#fin.cacher();
    this.#afficher('partie');
    this.#scenePartie.montrer(partie);
    this.#jeu.montrer(partie, this.#recordAvant);
    this.#enregistrer();
    this.#jeu.zone.focus({ preventScroll: true });
  }

  /** Commence une partie, après confirmation si une autre attend. Celle-ci a pu finir entre-temps dans une autre fenêtre. */
  #demanderUneNouvellePartie(): void {
    const enCours = this.#stockage.lirePartie();
    if (!enCours || enCours.bilan.lachers === 0) {
      this.#commencer();
      return;
    }
    this.#confirmer({
      titre: 'Commencer une nouvelle partie ?',
      texte: `La partie en cours s’arrêtera là, avec ${accorder(enCours.score, 'point')}.`,
      oui: 'Nouvelle partie',
      non: 'Garder ma partie',
      genre: 'principal',
      renoncer: () => this.#son.degeler(true),
      action: () => {
        this.#stockage.prendreLaMain();
        const encoreLa = this.#stockage.lirePartie();
        if (encoreLa) this.#inscrire(Partie.reprendre(encoreLa));
        this.#commencer();
      },
    });
  }

  /** Inscrit une partie terminée ou abandonnée au palmarès et l'oublie. Rend son rang. */
  #inscrire(partie: Partie): number | null {
    const date = Date.now();
    const { palmares, rang } = inscrire(this.#stockage.lirePalmares(), { ...partie.bilan, score: partie.score, date });
    this.#stockage.ecrirePalmares(palmares);
    this.#stockage.effacerPartie();
    this.#derniereDate = date;
    return rang;
  }

  #terminer(partie: Partie): void {
    this.#quitterLaVisee();
    const rang = this.#inscrire(partie);
    this.#avantFin = this.#scenePartie.endormir();
    this.#rang = rang;
  }

  #rang: number | null = null;

  #montrerLaFin(partie: Partie): void {
    this.#avantFin = null;
    this.#fin.montrer(partie, ecartAuRecord(partie.score, this.#recordAvant), this.#rang);
  }

  #allerALAccueil(): void {
    this.#enregistrer();
    this.#partie = null;
    this.#utilisation = null;
    this.#avantFin = null;
    this.#afficher('accueil');
    this.#accueil.prendreLeFocus();
  }

  #montrerLesScores(): void {
    this.#partie = null;
    this.#avantFin = null;
    this.#afficher('scores');
    this.#scores.montrer(this.#stockage.lirePalmares(), this.#derniereDate);
    this.#derniereDate = null;
  }

  #afficher(ecran: NomDEcran): void {
    this.#son.degeler(false);
    this.#ecran = ecran;
    this.#racine.dataset.ecran = ecran;
    this.#accueil.element.hidden = ecran !== 'accueil';
    this.#jeu.element.hidden = ecran !== 'partie';
    this.#scores.element.hidden = ecran !== 'scores';
    if (ecran === 'accueil') this.#rafraichirLAccueil();
    this.#mesurer();
  }

  #rafraichirLAccueil(): void {
    this.#accueil.rafraichir(this.#stockage.lirePartie()?.score ?? null, this.#stockage.disponible);
  }

  /** Sauvegarde la partie en cours. Si une autre fenêtre a pris la main, on s'arrête là. */
  #enregistrer(): void {
    this.#avantSauvegarde = INTERVALLE_DE_SAUVEGARDE;
    const partie = this.#partie;
    if (!partie || partie.finie || this.#dispossede) return;
    if (!this.#stockage.ecrirePartie(partie.exporter())) this.#cederLaMain();
    if (this.#averti || this.#stockage.disponible) return;
    this.#averti = true;
    this.#jeu.annoncer('Ce navigateur n’enregistre plus');
  }

  #cederLaMain(): void {
    if (this.#dispossede || this.#ecran !== 'partie' || !this.#partie || this.#partie.finie) return;
    this.#dispossede = true;
    this.#fermerLesDialogues();
    this.#annulerLaVisee();
    this.#son.figer();
    this.#ouvrir({
      titre: 'La partie continue ailleurs',
      contenu: [paragraphe('Pilastre est ouvert dans une autre fenêtre, et c’est là-bas que ta partie s’enregistre.')],
      actions: [
        { texte: 'Reprendre ici', genre: 'principal', action: () => this.#reprendre() },
        {
          texte: 'Accueil',
          action: () => {
            this.#partie = null;
            this.#afficher('accueil');
          },
        },
      ],
    });
  }

  /* ---------- Jouer ---------- */

  #lacher(): void {
    const partie = this.#partie;
    if (!partie) return;
    if (partie.lacher()) {
      this.#clicEnAttente = 0;
      this.#traiter(partie);
    } else {
      this.#clicEnAttente = MEMOIRE_DU_CLIC;
    }
  }

  #viserAuClavier(dt: number, partie: Partie): void {
    const sens = Number(this.#touches.has('droite')) - Number(this.#touches.has('gauche'));
    if (sens === 0) {
      this.#elanClavier = VITESSE_CLAVIER_MIN;
      return;
    }
    this.#elanClavier = Math.min(VITESSE_CLAVIER_MAX, this.#elanClavier + dt * 26);
    partie.viser(partie.visee + sens * this.#elanClavier * dt);
  }

  #choisirUnObjet(objet: Objet): void {
    const partie = this.#partie;
    if (!this.#joue || !partie) return;
    this.#clicEnAttente = 0;
    this.#jeu.zone.focus({ preventScroll: true });
    if (this.#utilisation) {
      const { phase, objet: enCours } = this.#utilisation;
      if (phase === 'lancer') return;
      this.#annulerLaVisee();
      if (enCours === objet) return;
    }
    if (partie.objets[objet] === 0) {
      this.#refuser(objet, `Plus ${objet === 'meteorite' ? 'de météorite' : objet === 'etoile' ? 'd’étoile filante' : 'd’onde gravitationnelle'}`);
      return;
    }
    if (partie.astres.length === 0) {
      this.#refuser(objet, 'La boîte est encore vide');
      return;
    }
    if (objet === 'onde') {
      if (partie.utiliserOnde()) this.#traiter(partie);
      else this.#refuser(objet, 'L’onde secoue déjà la boîte');
      return;
    }
    this.#utilisation = { objet, phase: 'visee' };
    this.#touches.clear();
    this.#scenePartie.visee = objet;
    const survole = this.#pointeur && this.#scenePartie.astreSous(this.#pointeur.x, this.#pointeur.y);
    this.#cibleAuPointeur = survole !== null;
    this.#scenePartie.cible = survole ?? cibleInitiale(partie.astres);
    this.#jeu.viser(objet);
    this.#son.jouer({ type: 'choisir' });
  }

  #refuser(objet: Objet, raison: string): void {
    this.#son.jouer({ type: 'refus' });
    this.#jeu.signaler(objet, 'refuse');
    this.#jeu.prevenir(raison);
  }

  #annulerLaVisee(): void {
    if (this.#utilisation?.phase !== 'visee') return;
    this.#quitterLaVisee();
    this.#son.jouer({ type: 'annuler' });
  }

  #quitterLaVisee(): void {
    this.#utilisation = null;
    this.#scenePartie.visee = null;
    this.#scenePartie.cible = null;
    this.#jeu.viser(null);
  }

  /** Lance l'objet choisi sur la cible désignée. Il n'est consommé qu'au moment de l'impact. */
  #lancer(): void {
    const partie = this.#partie;
    const cible = partie?.astres.find((astre) => astre.id === this.#scenePartie.cible);
    if (!partie || !cible || this.#utilisation?.phase !== 'visee') return;
    const { objet } = this.#utilisation;
    if (objet === 'etoile' && !partie.peutEvoluer(cible.id)) {
      this.#refuser(objet, 'Le Soleil est déjà au sommet');
      return;
    }
    this.#quitterLaVisee();
    const reste = objet === 'meteorite' ? this.#scenePartie.lancerMeteorite(cible) : this.#scenePartie.lancerEtoile(cible);
    this.#utilisation = { objet, phase: 'lancer', cible: cible.id, reste };
    this.#jeu.zone.focus({ preventScroll: true });
  }

  #avancerLUtilisation(dt: number, partie: Partie): void {
    const utilisation = this.#utilisation;
    if (utilisation?.phase !== 'lancer') return;
    const elan = ELANS[utilisation.objet];
    const annonce = utilisation.reste > elan;
    utilisation.reste -= dt;
    if (annonce && utilisation.reste <= elan) this.#annoncerLImpact(utilisation.objet, utilisation.cible);
    if (utilisation.reste > 0) return;
    this.#utilisation = null;
    if (utilisation.objet === 'meteorite') partie.utiliserMeteorite(utilisation.cible);
    else partie.utiliserEtoile(utilisation.cible);
    this.#traiter(partie);
  }

  /** Le bruit d'un objet part avant l'impact, pour que son temps fort tombe avec l'image. */
  #annoncerLImpact(objet: Visee, cible: number): void {
    const astre = this.#partie?.astres.find(({ id }) => id === cible);
    if (!astre) return;
    if (objet === 'meteorite') this.#son.jouer({ type: 'meteorite' });
    else this.#son.jouer({ type: 'etoile', niveau: (astre.niveau + 1) as Niveau });
  }

  /* ---------- Dialogues ---------- */

  #ouvrir(options: Parameters<typeof ouvrirDialogue>[0]): void {
    this.#touches.clear();
    this.#clicEnAttente = 0;
    const fermer = ouvrirDialogue({
      ...options,
      ferme: () => {
        this.#dialogues = this.#dialogues.filter((autre) => autre !== fermer);
        options.ferme?.();
        if (this.#dialogues.length === 0 && this.#ecran === 'partie') this.#jeu.zone.focus({ preventScroll: true });
      },
    });
    this.#dialogues.push(fermer);
  }

  #fermerLesDialogues(): void {
    for (const fermer of this.#dialogues.toReversed()) fermer();
  }

  /**
   * La pause fige le son avec l'image : une onde ou une supernova finissent ensemble à la reprise. Partir
   * vers un autre écran rend la musique, sans la fin d'un bruit dont l'image ne se voit plus.
   */
  #ouvrirLaPause(): void {
    if (!this.#joue) return;
    if (this.#utilisation?.phase === 'visee') this.#quitterLaVisee();
    this.#enregistrer();
    if (this.#dispossede) return;
    this.#son.figer();
    const reprendre = () => this.#son.degeler(true);
    this.#ouvrir({
      titre: 'Pause',
      classe: 'etroit',
      contenu: [paragraphe(this.#stockage.disponible ? 'Ta partie est enregistrée, tu peux fermer la fenêtre.' : RIEN_NE_S_ENREGISTRE)],
      actions: [
        { texte: 'Reprendre', genre: 'principal', action: reprendre },
        { texte: 'Règles', reste: true, action: () => this.#ouvrirLesRegles() },
        { texte: 'Réglages', reste: true, action: () => this.#ouvrirLesReglages() },
        { texte: 'Recommencer', action: () => this.#demanderUneNouvellePartie() },
        { texte: 'Accueil', action: () => this.#allerALAccueil() },
      ],
      quitter: reprendre,
    });
  }

  #ouvrirLesRegles(bouton = 'Fermer'): void {
    this.#son.degeler(false);
    const regles = new ContenuDesRegles(dessin);
    this.#regles = regles;
    this.#ouvrir({
      titre: 'Comment jouer',
      classe: 'large',
      contenu: regles.noeuds,
      actions: [{ texte: bouton, genre: 'principal' }],
      quitter: () => undefined,
      ferme: () => {
        regles.liberer();
        this.#regles = null;
      },
    });
  }

  #ouvrirLesReglages(): void {
    this.#son.degeler(false);
    this.#ouvrir({
      titre: 'Réglages',
      contenu: contenuDesReglages({
        reglages: this.#reglages,
        animationsReduites: this.#animationsReduites,
        changer: (changement, fini) => {
          this.#reglages = { ...this.#reglages, ...changement };
          this.#appliquerLesReglages();
          if (!fini) return;
          this.#stockage.ecrireReglages(this.#reglages);
          if (changement.effets !== undefined) this.#faireEntendreLeVolume();
        },
        effacer: () => this.#demanderLEffacement(),
      }),
      actions: [{ texte: 'Fermer', genre: 'principal' }],
      quitter: () => undefined,
    });
  }

  /** Un seul aperçu, une fois le curseur posé : au clavier, chaque cran passe pour un réglage terminé. */
  #faireEntendreLeVolume(): void {
    clearTimeout(this.#apercu);
    this.#apercu = setTimeout(() => this.#son.jouer({ type: 'fusion', niveau: 4, chaine: 1 }), DELAI_D_APERCU);
  }

  #demanderLEffacement(): void {
    this.#confirmer({
      titre: 'Effacer toutes les données ?',
      texte: 'Scores, statistiques, partie en cours et réglages seront supprimés de ce navigateur. C’est définitif.',
      oui: 'Tout effacer',
      non: 'Garder mes données',
      genre: 'danger',
      action: () => {
        this.#stockage.toutEffacer();
        this.#partie = null;
        this.#fermerLesDialogues();
        this.#reglages = this.#stockage.lireReglages();
        this.#appliquerLesReglages();
        this.#quitterLaVisee();
        this.#afficher('accueil');
        this.#accueil.prendreLeFocus();
      },
    });
  }

  #confirmer({ titre, texte, oui, non, genre, action, renoncer = () => undefined }: Confirmation): void {
    this.#ouvrir({
      titre,
      classe: 'etroit',
      contenu: [paragraphe(texte)],
      actions: [
        { texte: oui, genre, action },
        { texte: non, prudent: true, action: renoncer },
      ],
      quitter: renoncer,
    });
  }

  #appliquerLesReglages(): void {
    this.#son.reglerMusique(this.#reglages.musique);
    this.#son.reglerEffets(this.#reglages.effets);
    mouvement.reduit = this.#animationsReduites;
    document.documentElement.classList.toggle('animations-reduites', this.#animationsReduites);
  }

  /* ---------- Entrées ---------- */

  #ecouter(): void {
    const { element } = this.#jeu;
    ignorerLesGestesDeTrop();
    window.addEventListener('resize', () => this.#mesurer());
    this.#mouvementReduit.addEventListener('change', () => this.#appliquerLesReglages());

    window.addEventListener('pointermove', (e) => this.#suivreLePointeur(e));
    document.documentElement.addEventListener('pointerleave', () => {
      this.#pointeur = null;
      this.#sceneAccueil.suivre(null);
    });
    element.addEventListener('pointerdown', (e) => {
      this.#suivreLePointeur(e);
      if (e.button === 0 && e.pointerType === 'mouse') this.#agirSurLaBoite(e);
    });
    element.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse') return;
      this.#suivreLePointeur(e);
      this.#agirSurLaBoite(e);
    });
    element.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.#annulerLaVisee();
    });
    this.#accueil.pile.addEventListener('pointerdown', (e) => {
      const niveau = this.#sceneAccueil.chatouiller(e.clientX, e.clientY);
      if (niveau) this.#son.jouer({ type: 'fusion', niveau, chaine: 1 });
    });

    window.addEventListener('keydown', (e) => this.#surTouche(e));
    window.addEventListener('keyup', (e) => {
      const fleche = FLECHES[e.code];
      if (fleche) this.#touches.delete(fleche);
    });
    window.addEventListener('blur', () => this.#touches.clear());

    /* Au doigt, le navigateur n'autorise le son qu'au moment où l'on relâche. */
    for (const geste of ['pointerdown', 'pointerup', 'keydown'] as const) {
      window.addEventListener(geste, () => this.#son.reveiller(), { capture: true });
    }
    document.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('button, input')) return;
      this.#son.jouer({ type: 'bouton' });
      this.#clicSurUnBouton = { instant: performance.now(), x: e.clientX, y: e.clientY };
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.#enregistrer();
        this.#son.suspendre();
      } else {
        this.#son.reprendre();
      }
    });
    window.addEventListener('pagehide', () => this.#enregistrer());
    window.addEventListener('storage', () => {
      if (!this.#stockage.aLaMain) this.#cederLaMain();
      if (this.#ecran === 'accueil') this.#rafraichirLAccueil();
    });
  }

  #suivreLePointeur(e: PointerEvent): void {
    this.#pointeur = { x: e.clientX, y: e.clientY };
    if (this.#ecran === 'accueil') {
      const surLaPile = this.#dialogues.length === 0 && e.target instanceof Node && this.#accueil.pile.contains(e.target);
      this.#sceneAccueil.suivre(this.#pointeur, surLaPile);
      return;
    }
    if (!this.#joue || !this.#partie || surUneCommande(e)) return;
    if (this.#utilisation?.phase === 'visee') {
      this.#cibleAuPointeur = true;
      this.#scenePartie.cible = this.#scenePartie.astreSous(e.clientX, e.clientY);
    } else if (!this.#utilisation) {
      this.#partie.viser(this.#scenePartie.cadre.versMonde(e.clientX, e.clientY).x);
    }
  }

  /** On vise dans toute la fenêtre : un clic compte donc partout, sauf sur les boutons. */
  #agirSurLaBoite(e: PointerEvent): void {
    if (!this.#joue || surUneCommande(e) || this.#finitUnDoubleClic(e)) return;
    if (this.#utilisation?.phase === 'visee') this.#lancer();
    else if (!this.#utilisation) this.#lacher();
  }

  /** Vrai si un bouton se trouvait là il y a un instant : il a disparu entre les deux clics d'un double-clic. */
  #finitUnDoubleClic({ timeStamp, clientX, clientY }: PointerEvent): boolean {
    const clic = this.#clicSurUnBouton;
    if (!clic || timeStamp - clic.instant > DOUBLE_CLIC.delai) return false;
    return Math.hypot(clientX - clic.x, clientY - clic.y) < DOUBLE_CLIC.distance;
  }

  #surTouche(e: KeyboardEvent): void {
    if (this.#dialogues.length > 0 || e.ctrlKey || e.altKey || e.metaKey) return;
    if (this.#ecran !== 'partie') {
      if (e.code === 'Escape' && this.#ecran === 'scores') this.#allerALAccueil();
      if (this.#ecran === 'accueil' && document.activeElement === document.body && ['Enter', 'Space', 'ArrowDown'].includes(e.code)) {
        e.preventDefault();
        this.#accueil.prendreLeFocus();
      }
      return;
    }
    const partie = this.#partie;
    if (!this.#joue || !partie) return;

    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (e.repeat) return;
      if (this.#utilisation?.phase === 'visee' && e.code === 'Escape') this.#annulerLaVisee();
      else this.#ouvrirLaPause();
      return;
    }
    const objet = TOUCHES_DES_OBJETS[e.code];
    if (objet) {
      e.preventDefault();
      if (!e.repeat) this.#choisirUnObjet(objet);
      return;
    }
    const surUnBouton = document.activeElement instanceof HTMLButtonElement;
    const valide = e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter';
    if (valide && surUnBouton) return;

    const fleche = FLECHES[e.code];
    if (this.#utilisation) {
      if (!fleche && !valide) return;
      e.preventDefault();
      if (this.#utilisation.phase !== 'visee' || e.repeat) return;
      this.#cibleAuPointeur = false;
      if (fleche) this.#scenePartie.cible = cibleVoisine(partie.astres, this.#scenePartie.cible, fleche);
      else if (this.#scenePartie.cible === null) this.#scenePartie.cible = cibleInitiale(partie.astres);
      else this.#lancer();
      return;
    }
    if (fleche === 'gauche' || fleche === 'droite') {
      e.preventDefault();
      if (!this.#touches.has(fleche)) partie.viser(partie.visee + (fleche === 'droite' ? 0.12 : -0.12));
      this.#touches.add(fleche);
      return;
    }
    if (valide || fleche === 'bas') {
      e.preventDefault();
      if (!e.repeat) this.#lacher();
    }
  }

  /** Ajuste le canvas à la fenêtre et replace les scènes là où la page leur laisse de la place. */
  #mesurer(): void {
    const { width, height } = this.#canvas.getBoundingClientRect();
    const [largeur, hauteur] = [Math.round(width * densite()), Math.round(height * densite())];
    if (this.#canvas.width !== largeur || this.#canvas.height !== hauteur) {
      this.#canvas.width = largeur;
      this.#canvas.height = hauteur;
    }
    if (this.#ecran === 'accueil') this.#sceneAccueil.placer(zoneDe(this.#accueil.pile));
    if (this.#ecran === 'partie') this.#placerLaPartie();
  }

  /** Suit la page à chaque image : un texte qui change de longueur peut déplacer les panneaux. */
  #placerLaPartie(): void {
    this.#scenePartie.placer(zoneDe(this.#jeu.zone), zoneDe(this.#jeu.placeDuSuivant));
  }
}

/** Vrai au-dessus d'un bouton ou de la consigne : la souris n'y vise plus la boîte. */
function surUneCommande(e: PointerEvent): boolean {
  return e.target instanceof Element && e.target.closest('button, .consigne') !== null;
}

function zoneDe(element: HTMLElement) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left, y: top, largeur: width, hauteur: height };
}

function paragraphe(texte: string): HTMLParagraphElement {
  const p = document.createElement('p');
  p.textContent = texte;
  return p;
}

/** Certains navigateurs refusent jusqu'à la simple lecture de `localStorage`. */
function ouvrirLeStockage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
