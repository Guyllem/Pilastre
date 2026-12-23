import { pointDeChute } from '../jeu/chute.ts';
import { DELAI_DEFLAGRATION, DUREE_ONDE, HAUTEUR, LARGEUR, PAS, Y_LACHER } from '../jeu/constantes.ts';
import type { Evenement } from '../jeu/evenements.ts';
import type { AstreEnJeu } from '../jeu/monde.ts';
import { NIVEAU_MAX, POINTS_SUPERNOVA, fiche, type Niveau } from '../jeu/niveaux.ts';
import { deplacementOnde } from '../jeu/onde.ts';
import type { Partie } from '../jeu/partie.ts';
import type { DessinAstres } from './astres/contrat.ts';
import { Boite } from './boite.ts';
import { Cadre, type Zone } from './cadre.ts';
import { accelerer, borner, freiner, melanger, portion } from './courbes.ts';
import {
  ENCRES_DES_ASTRES,
  Effets,
  anneauDeTrame,
  chuteDeMeteorite,
  effondrement,
  pointsGagnes,
  rides,
  ronflement,
  supernova,
  volDEtoile,
} from './effets.ts';
import { ENCRES } from './encres.ts';
import { Gouttes } from './gouttes.ts';
import { mouvement } from './mouvement.ts';
import { Satellite } from './satellite.ts';
import { VieAstre, type Perception } from './vie.ts';

/** Objet en train de choisir sa cible. */
export type Visee = 'meteorite' | 'etoile';

interface Fantome {
  vie: VieAstre;
  rayon: number;
  x: number;
  y: number;
  versX: number;
  versY: number;
  age: number;
}

const DUREE_FANTOME = 0.11;
const DUREE_TRANSFERT = 0.34;
/** Avancement du transfert à partir duquel les bras du satellite se referment sur l'astre qui arrive. */
const PRISE = 0.7;
const RAYON_SUIVANT_MAX = 46;
/** En dessous, en pixels, un astre qui apparaît ou s'éloigne ne se voit plus : on ne le dessine pas. */
const RAYON_VISIBLE = 3;

/**
 * Tout ce que l'on voit d'une partie dans le canvas : la boîte, les astres, le satellite et les effets.
 *
 * La scène ne décide de rien. Elle lit l'état de la `Partie`, réagit à ses événements, et dessine.
 */
export class ScenePartie {
  readonly #dessin: DessinAstres;
  readonly #boite = new Boite();
  readonly #satellite = new Satellite();
  readonly #effets = new Effets();
  /** Effets qui passent derrière les astres. */
  readonly #effetsDeFond = new Effets();
  readonly #gouttes = new Gouttes();
  #cadre = new Cadre({ x: 0, y: 0, largeur: 800, hauteur: 900 });
  #zoneSuivant: Zone | null = null;
  #partie: Partie | null = null;
  #vies = new Map<number, VieAstre>();
  #tenu: VieAstre | null = null;
  #suivant: VieAstre | null = null;
  #ageDuSuivant = 1;
  /** Éloignement du satellite pendant la visée d'un objet : 0 au premier plan, 1 hors de vue. */
  #retrait = 0;
  #fantomes: Fantome[] = [];
  #temps = 0;
  #secousse = 0;
  #chaleur = 0;
  #danger = 0;
  #attention = { x: LARGEUR / 2, y: Y_LACHER, restante: 0 };
  #viseeAvant = LARGEUR / 2;
  #immobile = 0;
  #sommeil: number | null = null;
  #endormis = new Set<number>();

  /** Objet qui attend une cible, et astre actuellement désigné. */
  visee: Visee | null = null;
  cible: number | null = null;

  constructor(dessin: DessinAstres) {
    this.#dessin = dessin;
  }

  get cadre(): Cadre {
    return this.#cadre;
  }

  /** Place la scène à l'écran : zone de jeu, et emplacement de l'astre suivant s'il est affiché. */
  placer(zone: Zone, suivant: Zone | null): void {
    this.#cadre = new Cadre(zone);
    this.#zoneSuivant = suivant;
  }

  /** Montre une partie, nouvelle ou reprise, sans rejouer d'animation d'arrivée. */
  montrer(partie: Partie): void {
    this.#partie = partie;
    this.#effets.vider();
    this.#effetsDeFond.vider();
    this.#gouttes.vider();
    this.#fantomes = [];
    this.#sommeil = null;
    this.#endormis.clear();
    this.#secousse = 0;
    this.#chaleur = partie.proximite;
    this.#retrait = 0;
    this.#ageDuSuivant = 1;
    this.visee = null;
    this.cible = null;
    this.#vies = new Map(partie.astres.map((astre) => [astre.id, this.#animer(astre.niveau, astre.id, astre.angle)]));
    this.#tenu = partie.courant === null ? null : this.#animer(partie.courant, 7001);
    this.#suivant = this.#animer(partie.suivant, 7002);
    this.#satellite.poser(partie.visee, fiche(partie.courant ?? partie.suivant).rayon);
  }

  /** Astre sous un point de l'écran, avec une petite tolérance pour les plus petits. */
  astreSous(xEcran: number, yEcran: number): number | null {
    if (!this.#partie) return null;
    const { x, y } = this.#cadre.versMonde(xEcran, yEcran);
    let meilleur: { id: number; ecart: number } | null = null;
    for (const astre of this.#partie.astres) {
      const ecart = Math.hypot(astre.x - x, astre.y - y) - astre.rayon;
      if (ecart < 0.3 && (!meilleur || ecart < meilleur.ecart)) meilleur = { id: astre.id, ecart };
    }
    return meilleur?.id ?? null;
  }

  /** Lance la météorite vers sa cible et rend la durée de sa chute, en secondes. */
  lancerMeteorite(cible: AstreEnJeu): number {
    const effet = chuteDeMeteorite(cible.x, cible.y);
    this.#effets.ajouter(effet);
    this.#vies.get(cible.id)?.ressentir('panique', effet.duree + 0.1);
    return effet.duree;
  }

  /** Lance l'étoile filante vers sa cible et rend la durée de son vol, en secondes. */
  lancerEtoile(cible: AstreEnJeu): number {
    const effet = volDEtoile(cible.x, cible.y);
    this.#effets.ajouter(effet);
    this.#vies.get(cible.id)?.ressentir('surprise', effet.duree + 0.1);
    return effet.duree;
  }

  /** Endort toute la pile, de bas en haut, et rend la durée de la scène, en secondes. */
  endormir(): number {
    this.#sommeil = 0;
    return 1.9;
  }

  reagir(evenements: readonly Evenement[]): void {
    for (const evenement of evenements) this.#reagirA(evenement);
  }

  /** Fait vivre la scène. `dtDuJeu` est nul quand la partie est figée, le temps d'utiliser un objet. */
  avancer(dt: number, dtDuJeu = dt): void {
    const partie = this.#partie;
    if (!partie) return;
    this.#temps += dt;
    this.#secousse *= Math.exp(-dt * 7);
    this.#ageDuSuivant = Math.min(1, this.#ageDuSuivant + dt / 0.3);
    const retrait = this.visee ? 1 : 0;
    this.#retrait += (retrait - this.#retrait) * (mouvement.reduit ? 1 : 1 - Math.exp(-dt * 13));
    this.#chaleur += (partie.proximite - this.#chaleur) * (1 - Math.exp(-dt * 6));
    this.#danger = partie.danger;
    this.#effets.avancer(dt, dtDuJeu);
    this.#effetsDeFond.avancer(dt, dtDuJeu);
    this.#gouttes.avancer(dt);
    for (const fantome of this.#fantomes) fantome.age += dt;
    this.#fantomes = this.#fantomes.filter((fantome) => fantome.age < DUREE_FANTOME);

    this.#suivreLAttention(dt, partie);
    this.#faireVivre(dt, partie);
    const enMain = this.#transfert(partie) > PRISE ? fiche(partie.courant ?? partie.suivant).rayon : null;
    this.#satellite.avancer(dt, partie.visee, enMain);
    if (this.#danger > 0 && !mouvement.reduit) this.#cracher(dt);
    if (this.#sommeil !== null) this.#endormirPeuAPeu(dt, partie);
  }

  /** Dessine la scène ; `ctx` est dans le repère des pixels CSS de la fenêtre. */
  dessiner(ctx: CanvasRenderingContext2D): void {
    const partie = this.#partie;
    if (!partie) return;
    const { echelle, ox, oy } = this.#cadre;
    const fraction = partie.finie ? 1 : partie.fraction;
    const onde = mouvement.reduit ? { x: 0, y: 0 } : deplacementOnde(partie.onde > 0 ? DUREE_ONDE - partie.onde : 0);
    const tremble = this.#secousse * echelle;
    const densite = ctx.getTransform().a;
    const caler = (valeur: number) => Math.round(valeur * densite) / densite;
    const dx = caler(ox) + onde.x * echelle + Math.sin(this.#temps * 71) * tremble;
    const dy = caler(oy) + onde.y * echelle + Math.sin(this.#temps * 57 + 1) * tremble;
    const dansLeMonde = (dessiner: () => void) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(echelle, echelle);
      dessiner();
      ctx.restore();
    };

    ctx.save();
    dansLeMonde(() => {
      this.#boite.dessiner(ctx, this.#chaleur, this.#danger, this.#temps);
      this.#effetsDeFond.dessiner(ctx);
      if (!partie.finie && !this.visee && partie.courant !== null) this.#dessinerLaVisee(ctx, partie, partie.courant);
    });

    const visibles = partie.astres.flatMap((astre) => {
      const vie = this.#vies.get(astre.id);
      if (!vie) return [];
      const { x, y } = astre.apparence(fraction);
      return [{ astre, vie, x: dx + x * echelle, y: dy + y * echelle, rayon: astre.rayon * echelle }];
    });
    const tenu = this.#placerLeTenu(partie, dx, dy);

    for (const v of visibles) this.#dessinerUnAstre(ctx, v.vie, v.x, v.y, v.rayon, 'arriere');
    if (tenu) this.#dessinerUnAstre(ctx, tenu.vie, tenu.x, tenu.y, tenu.rayon, 'arriere');
    for (const fantome of this.#fantomes) {
      const t = accelerer(fantome.age / DUREE_FANTOME);
      const x = dx + melanger(fantome.x, fantome.versX, t) * echelle;
      const y = dy + melanger(fantome.y, fantome.versY, t) * echelle;
      this.#dessinerUnAstre(ctx, fantome.vie, x, y, fantome.rayon * echelle * (1 - t * 0.45), 'corps');
    }
    for (const v of visibles) this.#dessinerUnAstre(ctx, v.vie, v.x, v.y, v.rayon, 'corps');
    if (tenu) this.#dessinerUnAstre(ctx, tenu.vie, tenu.x, tenu.y, tenu.rayon, 'corps');
    if (tenu?.vie !== this.#suivant) this.#dessinerLeSuivant(ctx);

    dansLeMonde(() => {
      if (!partie.finie && this.#retrait < 0.97) this.#satellite.dessiner(ctx, Y_LACHER, this.#temps, 1 - this.#retrait);
      if (this.visee && this.cible !== null) this.#dessinerLeReticule(ctx, partie);
      this.#gouttes.dessiner(ctx);
      this.#effets.dessiner(ctx);
    });
    ctx.restore();
  }

  #animer(niveau: Niveau, graine: number, angle = 0, naissance = false): VieAstre {
    return new VieAstre({
      niveau,
      graine,
      angle,
      naissance,
      visagePour: this.#dessin.visagePour,
    });
  }

  #reagirA(evenement: Evenement): void {
    switch (evenement.type) {
      case 'lacher': {
        const vie = this.#tenu ?? this.#animer(evenement.niveau, evenement.id);
        vie.ressentir('surprise', 0.5);
        this.#vies.set(evenement.id, vie);
        this.#tenu = null;
        this.#satellite.lacher();
        break;
      }
      case 'pret':
        this.#tenu = this.#suivant ?? this.#animer(evenement.niveau, this.#temps * 1000);
        this.#suivant = this.#animer(this.#partie!.suivant, 1 + Math.floor(this.#temps * 1000));
        this.#ageDuSuivant = mouvement.reduit ? 1 : 0;
        break;
      case 'impact':
        this.#reagirAuChoc(evenement);
        break;
      case 'fusion':
        this.#absorber(evenement.parents, evenement.x, evenement.y);
        this.#naitre(evenement.id, evenement.niveau, evenement.x, evenement.y);
        this.#afficherLesPoints(evenement.x, evenement.y - fiche(evenement.niveau).rayon, evenement.points, 0.42 + evenement.niveau * 0.055);
        break;
      case 'evolution':
        this.#vies.delete(evenement.ancien);
        this.#naitre(evenement.id, evenement.niveau, evenement.x, evenement.y);
        break;
      case 'supernova':
        this.#absorber(evenement.parents, evenement.x, evenement.y);
        this.#regarder(evenement.x, evenement.y, 2.5);
        if (!mouvement.reduit) this.#effets.ajouter(effondrement(evenement.x, evenement.y));
        for (const vie of this.#vies.values()) vie.ressentir('inquietude', DELAI_DEFLAGRATION);
        break;
      case 'deflagration':
        this.#exploser(evenement.x, evenement.y);
        break;
      case 'meteorite':
        this.#vies.delete(evenement.id);
        this.#regarder(evenement.x, evenement.y, 0.9);
        this.#secouer(0.09);
        this.#eclabousser({
          x: evenement.x,
          y: evenement.y,
          nombre: 16 + evenement.niveau * 4,
          encres: [...ENCRES_DES_ASTRES[evenement.niveau], 'brun'],
          vitesse: 9 + evenement.niveau * 0.7,
          taille: 0.1 + evenement.niveau * 0.022,
          depart: fiche(evenement.niveau).rayon * 0.5,
        });
        this.#effets.ajouter(anneauDeTrame(evenement.x, evenement.y, fiche(evenement.niveau).rayon, 'orange', 0.55));
        for (const vie of this.#vies.values()) vie.ressentir('surprise', 0.5);
        break;
      case 'onde':
        this.#effetsDeFond.ajouter(rides(DUREE_ONDE));
        for (const vie of this.#vies.values()) vie.ressentir('choc', DUREE_ONDE * 0.85);
        break;
      case 'objetGagne':
      case 'fin':
        break;
    }
  }

  #reagirAuChoc({ id, autre, force, x, y }: Extract<Evenement, { type: 'impact' }>): void {
    const astre = this.#partie?.astres.find((a) => a.id === id);
    if (!astre) return;
    const axe = Math.atan2(y - astre.y, x - astre.x);
    this.#vies.get(id)?.heurter(force, axe);
    if (autre !== null) this.#vies.get(autre)?.heurter(force * 0.7, axe);
    if (force <= 0.35) return;
    this.#eclabousser({
      x,
      y,
      nombre: Math.round(force * 6),
      encres: ENCRES_DES_ASTRES[astre.niveau],
      vitesse: force * 4,
      taille: 0.05 + force * 0.03,
      direction: axe + Math.PI,
      ouverture: 2.4,
      duree: 0.4,
    });
  }

  #eclabousser(gouttes: Parameters<Gouttes['projeter']>[0]): void {
    if (!mouvement.reduit) this.#gouttes.projeter(gouttes);
  }

  /** Les deux parents se précipitent l'un vers l'autre avant de disparaître. */
  #absorber(parents: readonly number[], versX: number, versY: number): void {
    for (const id of parents) {
      const vie = this.#vies.get(id);
      const derniere = this.#dernieresPositions.get(id);
      this.#vies.delete(id);
      if (!vie || !derniere || mouvement.reduit) continue;
      vie.ressentir('joie', 1);
      this.#fantomes.push({ vie, ...derniere, versX, versY, age: 0 });
    }
  }

  /** L'astre créé apparaît encres séparées, puis se cale : plus il est grand, plus l'effet est ample. */
  #naitre(id: number, niveau: Niveau, x: number, y: number): void {
    const { rayon } = fiche(niveau);
    const ampleur = niveau / NIVEAU_MAX;
    const vie = this.#animer(niveau, id, 0, true);
    vie.ressentir('joie', 0.9 + ampleur * 0.8);
    this.#vies.set(id, vie);
    this.#regarder(x, y, 0.5 + ampleur * 0.7);
    this.#effets.ajouter(anneauDeTrame(x, y, rayon, ENCRES_DES_ASTRES[niveau][0]!, ampleur));
    if (niveau >= 7) this.#secouer((niveau - 6) * 0.022);
    this.#eclabousser({
      x,
      y,
      nombre: 6 + Math.round(niveau * 3.4),
      encres: ENCRES_DES_ASTRES[niveau],
      vitesse: 4.5 + niveau * 0.95,
      taille: 0.07 + niveau * 0.014,
      depart: rayon * 0.75,
      duree: 0.55 + ampleur * 0.45,
    });
  }

  /** Affiche les points gagnés ; ceux d'une réaction en chaîne se rangent les uns au-dessus des autres. */
  #afficherLesPoints(x: number, y: number, points: number, taille: number): void {
    const recents = this.#derniersPoints.filter((p) => this.#temps - p.instant < 0.75);
    let hauteur = y;
    for (const p of recents) {
      if (Math.abs(p.x - x) < 1.6 && Math.abs(p.y - hauteur) < taille) hauteur = p.y - taille;
    }
    this.#derniersPoints = [...recents, { x, y: hauteur, instant: this.#temps }];
    this.#effets.ajouter(pointsGagnes(x, hauteur, points, taille));
  }

  #derniersPoints: { x: number; y: number; instant: number }[] = [];

  #exploser(x: number, y: number): void {
    this.#secouer(0.24);
    if (!mouvement.reduit) this.#effets.ajouter(supernova(x, y));
    this.#eclabousser({
      x,
      y,
      nombre: 110,
      encres: ['jaune', 'orange', 'vermillon', 'papier'],
      vitesse: 21,
      taille: 0.24,
      depart: 1.5,
      duree: 1.6,
    });
    this.#effets.ajouter(anneauDeTrame(x, y, 3, 'jaune', 1));
    this.#effets.ajouter(pointsGagnes(x, y, POINTS_SUPERNOVA, 1.5));
    for (const vie of this.#vies.values()) vie.ressentir('surprise', 1.4);
  }

  #secouer(amplitude: number): void {
    if (!mouvement.reduit) this.#secousse = Math.max(this.#secousse, amplitude);
  }

  #regarder(x: number, y: number, duree: number): void {
    this.#attention = { x, y, restante: duree };
  }

  /** Les astres suivent des yeux ce qui se passe, sinon l'astre que l'on s'apprête à lâcher. */
  #suivreLAttention(dt: number, partie: Partie): void {
    this.#immobile = Math.abs(partie.visee - this.#viseeAvant) > 0.01 ? 0 : this.#immobile + dt;
    this.#viseeAvant = partie.visee;
    this.#attention.restante -= dt;
    if (this.#attention.restante > 0) return;
    const enChute = partie.astres.find((astre) => astre.grace > 0.6);
    this.#attention.x = enChute?.x ?? partie.visee;
    this.#attention.y = enChute?.y ?? Y_LACHER;
  }

  readonly #dernieresPositions = new Map<number, { x: number; y: number; rayon: number }>();

  #faireVivre(dt: number, partie: Partie): void {
    const interet = this.#attention.restante > 0 ? 1 : 1 - portion(this.#immobile, 1.5, 4) * 0.85;
    this.#dernieresPositions.clear();
    for (const astre of partie.astres) {
      this.#dernieresPositions.set(astre.id, { x: astre.x, y: astre.y, rayon: astre.rayon });
      const vie = this.#vies.get(astre.id);
      if (!vie) continue;
      const { x, y } = this.#regardVers(astre.x, astre.y, astre.id, interet);
      const perception: Perception = {
        angle: astre.apparence(partie.fraction).angle,
        vitesse: Math.hypot(astre.vx, astre.vy),
        regardX: x,
        regardY: y,
        danger: Math.min(1, astre.dehors / 2),
        proche: astre.grace <= 0 && astre.y - astre.rayon < 0.45,
        attentif: false,
      };
      if (this.visee && this.cible === astre.id) {
        vie.ressentir(this.visee === 'meteorite' ? 'inquietude' : 'joie', 0.1);
      }
      vie.avancer(dt, perception);
    }
    const calme = { angle: 0, vitesse: 0, danger: 0, proche: false, attentif: this.#immobile < 1 };
    const penche = Math.sin(this.#temps * 0.9) * 0.3;
    this.#tenu?.avancer(dt, { ...calme, regardX: penche, regardY: 0.7 });
    this.#suivant?.avancer(dt, { ...calme, regardX: penche, regardY: Math.cos(this.#temps * 0.7) * 0.25 });
  }

  #regardVers(x: number, y: number, id: number, interet: number): { x: number; y: number } {
    const dx = this.#attention.x - x;
    const dy = this.#attention.y - y;
    const distance = Math.hypot(dx, dy) || 1;
    const force = Math.min(1, distance / 2) * 0.95;
    const reverieX = Math.sin(this.#temps * 0.41 + id * 1.7) * 0.6;
    const reverieY = Math.sin(this.#temps * 0.29 + id * 2.9) * 0.35;
    return {
      x: melanger(reverieX, (dx / distance) * force, interet),
      y: melanger(reverieY, (dy / distance) * force, interet),
    };
  }

  /** Étincelles du grattoir, de plus en plus nombreuses à l'approche de la défaite. */
  #cracher(dt: number): void {
    if (Math.random() > dt * (14 + this.#danger * 60)) return;
    const brule = (LARGEUR / 2) * this.#danger;
    this.#gouttes.projeter({
      x: Math.random() < 0.5 ? brule : LARGEUR - brule,
      y: -0.25,
      nombre: 1 + Math.round(this.#danger * 2),
      encres: ['jaune', 'orange', 'papier'],
      vitesse: 5 + this.#danger * 4,
      taille: 0.075,
      direction: -Math.PI / 2,
      ouverture: 2,
      duree: 0.45,
    });
  }

  #endormirPeuAPeu(dt: number, partie: Partie): void {
    this.#sommeil! += dt;
    const front = HAUTEUR - (this.#sommeil! / 1.4) * (HAUTEUR + 3);
    for (const astre of partie.astres) {
      if (astre.y < front || this.#endormis.has(astre.id)) continue;
      this.#endormis.add(astre.id);
      this.#vies.get(astre.id)?.endormir();
      if (!mouvement.reduit && (astre.niveau >= 5 || astre.id % 4 === 0)) {
        this.#effets.ajouter(
          ronflement(astre.x + astre.rayon * 0.5, astre.y - astre.rayon * 0.5, 0.35 + astre.niveau * 0.05),
        );
      }
    }
  }

  /** Avancement (0 à 1) de l'astre suivant vers le satellite : il arrive juste à temps pour être lâché. */
  #transfert(partie: Partie): number {
    if (partie.courant !== null) return 1;
    if (partie.finie || mouvement.reduit) return 0;
    return 1 - borner((partie.attente - partie.fraction * PAS) / DUREE_TRANSFERT, 0, 1);
  }

  /** Astre tenu par le satellite, ou déjà en route vers lui depuis l'emplacement « Ensuite ». */
  #placerLeTenu(partie: Partie, dx: number, dy: number) {
    if (partie.finie) return null;
    const { echelle } = this.#cadre;
    const rayon = fiche(partie.courant ?? partie.suivant).rayon * echelle;
    const arrivee = { x: dx + this.#satellite.x * echelle, y: dy + Y_LACHER * echelle };
    if (partie.courant !== null) {
      if (!this.#tenu || this.#retrait > 0.97) return null;
      return { vie: this.#tenu, ...arrivee, rayon: rayon * (1 - this.#retrait) };
    }
    const depart = this.#placeDuSuivant();
    const t = freiner(this.#transfert(partie)) * (1 - this.#retrait);
    if (!this.#suivant || !depart || t <= 0) return null;
    return {
      vie: this.#suivant,
      x: melanger(depart.x, arrivee.x, t),
      y: melanger(depart.y, arrivee.y, t) - Math.sin(t * Math.PI) * echelle * 0.9,
      rayon: melanger(depart.rayon, rayon, t),
    };
  }

  /** Centre et rayon, à l'écran, de l'astre montré dans l'emplacement « Ensuite ». */
  #placeDuSuivant(): { x: number; y: number; rayon: number } | null {
    const zone = this.#zoneSuivant;
    if (!zone || !this.#suivant) return null;
    const place = Math.min(zone.largeur, zone.hauteur) / 2;
    return {
      x: zone.x + zone.largeur / 2,
      y: zone.y + zone.hauteur / 2,
      rayon: Math.min(fiche(this.#suivant.niveau).rayon * this.#cadre.echelle, RAYON_SUIVANT_MAX, place),
    };
  }

  #dessinerLeSuivant(ctx: CanvasRenderingContext2D): void {
    const place = this.#placeDuSuivant();
    if (!place || !this.#suivant) return;
    this.#dessinerUnAstre(ctx, this.#suivant, place.x, place.y, place.rayon * freiner(this.#ageDuSuivant), 'corps');
  }

  #dessinerUnAstre(
    ctx: CanvasRenderingContext2D,
    vie: VieAstre,
    x: number,
    y: number,
    rayon: number,
    passe: 'arriere' | 'corps',
  ): void {
    const taille = rayon * vie.echelle;
    if (taille < RAYON_VISIBLE) return;
    const e = vie.ecrasement;
    ctx.save();
    ctx.translate(x, y);
    if (Math.abs(e) > 0.002) {
      ctx.rotate(vie.axeEcrasement);
      ctx.translate(rayon * e * 0.8, 0);
      ctx.scale(1 - e, 1 + e * 0.55);
      ctx.rotate(-vie.axeEcrasement);
    }
    const pose = vie.pose();
    if (passe === 'arriere') this.#dessin.dessinerArriere(ctx, vie.niveau, 0, 0, taille, pose);
    else this.#dessin.dessinerCorps(ctx, vie.niveau, 0, 0, taille, pose);
    ctx.restore();
  }

  /** Pointillé de visée, et silhouette de l'astre à l'endroit où il se posera. */
  #dessinerLaVisee(ctx: CanvasRenderingContext2D, partie: Partie, niveau: Niveau): void {
    const { rayon } = fiche(niveau);
    const x = this.#satellite.x;
    const { y } = pointDeChute(partie.astres, rayon, x);
    ctx.fillStyle = ENCRES.papier;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    for (let p = Y_LACHER + rayon + 0.32; p < y - rayon - 0.1; p += 0.36) {
      ctx.moveTo(x + 0.045, p);
      ctx.arc(x, p, 0.045, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.strokeStyle = ENCRES.papier;
    ctx.lineWidth = 0.05;
    ctx.setLineDash([0.14, 0.13]);
    ctx.beginPath();
    ctx.arc(x, y, rayon - 0.03, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** Repère autour de l'astre désigné par la météorite ou l'étoile filante. */
  #dessinerLeReticule(ctx: CanvasRenderingContext2D, partie: Partie): void {
    const astre = partie.astres.find((a) => a.id === this.cible);
    if (!astre) return;
    const interdit = this.visee === 'etoile' && !partie.peutEvoluer(astre.id);
    const r = astre.rayon + 0.2 + Math.sin(this.#temps * 6) * 0.035;
    ctx.save();
    ctx.translate(astre.x, astre.y);
    ctx.rotate(this.#temps * 0.8);
    ctx.lineCap = 'round';
    for (const [epaisseur, encre] of [
      [0.24, ENCRES.nuitProfonde],
      [0.12, interdit ? ENCRES.cendre : this.visee === 'meteorite' ? ENCRES.vermillon : ENCRES.jaune],
    ] as const) {
      ctx.strokeStyle = encre;
      ctx.lineWidth = epaisseur;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, a, a + Math.PI / 3.2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
