import { Hasard } from '../jeu/hasard.ts';
import type { Niveau } from '../jeu/niveaux.ts';
import type { DessinAstres, Expression, PoseAstre, Visage } from './astres/contrat.ts';
import { borner, parPetitsPas } from './courbes.ts';
import { manieDe } from './manies.ts';
import { mouvement } from './mouvement.ts';

/** Ce qu'un astre perçoit de la partie à un instant donné. */
export interface Perception {
  /** Angle de son corps physique. */
  angle: number;
  /** Vitesse, en unités du monde par seconde. */
  vitesse: number;
  /** Direction de ce qui attire son regard, chaque axe entre -1 et 1. */
  regardX: number;
  regardY: number;
  /** Temps passé hors limite, de 0 à 1. */
  danger: number;
  /** Il est tout près de la limite. */
  proche: boolean;
  /** Quelque chose bouge autour de lui : il ne s'assoupit pas. */
  attentif: boolean;
}

interface Options {
  niveau: Niveau;
  visagePour: DessinAstres['visagePour'];
  graine: number;
  /** Angle actuel de son corps physique. */
  angle?: number;
  /** Vrai s'il vient de naître d'une fusion : ses encres arrivent séparées puis se calent. */
  naissance?: boolean;
}

const DUREE_NAISSANCE = 0.42;
const DUREE_CLIN = 0.17;
const REPOS_AVANT_REDRESSEMENT = 0.45;
const VITESSE_DE_REPOS = 0.4;
const ENNUI_AVANT_SOMMEIL = 38;
const CHOC_GRIMACANT = 0.22;

/** Vitesses auxquelles un astre se laisse aller à sa manie, puis s'en détourne, par seconde. */
const DETENTE = 1.6;
const ATTENTION = 9;

const RAIDEUR = 620;
const AMORTI = 15;

/**
 * Tout ce qui fait qu'un astre a l'air vivant : expressions, clignements, écrasement à l'impact,
 * naissance, et façon de se redresser après avoir roulé.
 *
 * Son corps physique n'en sait rien : un disque au repos peut tourner sur lui-même sans rien
 * déplacer, et l'astre retrouve ainsi toujours un visage droit et reconnaissable.
 */
export class VieAstre {
  readonly niveau: Niveau;
  readonly #visagePour: DessinAstres['visagePour'];
  readonly #hasard: Hasard;
  readonly #inclinaison: number;
  #visage: Visage;
  #temps: number;
  #humeur: Expression | null = null;
  #humeurRestante = 0;
  #endormi = false;
  #ennui = 0;
  #clin = 0;
  #prochainClin: number;
  #angle: number;
  /** Écart entre l'angle du corps et celui du visage, que l'astre ajuste pour rester droit. */
  #decalage: number;
  #elan = 0;
  #repos = 0;
  #regardX = 0;
  #regardY = 0;
  #tranquillite = 0;
  #naissance: number;
  #ecrasement = 0;
  #vitesseEcrasement = 0;
  /** Direction du dernier choc, dans laquelle le corps s'écrase. */
  axeEcrasement = 0;

  constructor({ niveau, visagePour, graine, angle = 0, naissance = false }: Options) {
    this.niveau = niveau;
    this.#visagePour = visagePour;
    this.#hasard = new Hasard(graine * 2654435761);
    this.#inclinaison = (this.#hasard.reel() - 0.5) * 0.34;
    this.#visage = visagePour(niveau, 'calme');
    this.#temps = this.#hasard.reel() * 10;
    this.#prochainClin = 0.6 + this.#hasard.reel() * 4;
    this.#angle = angle;
    this.#decalage = tour(this.#inclinaison - angle);
    this.#naissance = naissance && !mouvement.reduit ? 0 : 1;
  }

  /** Écrasement en cours, de l'ordre de ±0,15 ; positif quand le corps est aplati. */
  get ecrasement(): number {
    return this.#ecrasement;
  }

  /** Taille à l'affichage, 1 une fois l'astre bien né. */
  get echelle(): number {
    const t = this.#naissance;
    if (t >= 1) return 1;
    const depassement = 2.1;
    return 0.45 + 0.55 * (1 + (depassement + 1) * (t - 1) ** 3 + depassement * (t - 1) ** 2);
  }

  /** Réaction passagère : elle s'efface au bout de `duree` secondes. */
  ressentir(expression: Expression, duree: number): void {
    this.#humeur = expression;
    this.#humeurRestante = duree;
    this.#ennui = 0;
  }

  /** Reçoit un choc de force 0 à 1, dans la direction `axe` (radians, repère de l'écran). */
  heurter(force: number, axe: number): void {
    this.#ennui = 0;
    if (force > CHOC_GRIMACANT) this.ressentir('choc', 0.16 + force * 0.25);
    if (mouvement.reduit) return;
    this.axeEcrasement = axe;
    this.#vitesseEcrasement += force * 5.2;
  }

  /** La partie est finie : il s'endort pour de bon. */
  endormir(): void {
    this.#endormi = true;
  }

  avancer(dt: number, perception: Perception): void {
    this.#temps += dt;
    this.#naissance = mouvement.reduit ? 1 : Math.min(1, this.#naissance + dt / DUREE_NAISSANCE);
    this.#humeurRestante -= dt;
    const occupe = perception.attentif || perception.vitesse > VITESSE_DE_REPOS || perception.danger > 0;
    this.#ennui = occupe ? 0 : this.#ennui + dt;

    const expression = this.#expression(perception);
    const cible = this.#visagePour(this.niveau, expression);
    const glissement = 1 - Math.exp(-dt * 17);
    const visage = { ...this.#visage };
    for (const cle of Object.keys(visage) as (keyof Visage)[]) {
      visage[cle] += (cible[cle] - visage[cle]) * glissement;
    }
    this.#visage = visage;

    const suivi = 1 - Math.exp(-dt * 9);
    this.#regardX += (perception.regardX - this.#regardX) * suivi;
    this.#regardY += (perception.regardY - this.#regardY) * suivi;

    this.#cligner(dt);
    this.#rebondir(dt);
    this.#seRedresser(dt, perception);
    this.#seDetendre(dt, expression);
  }

  pose(): PoseAstre {
    const manie = manieDe(this.niveau, this.#temps, this.#tranquillite);
    return {
      angle: this.#angle + this.#decalage + manie.penche,
      regardX: borner(this.#regardX + manie.lacet, -1, 1),
      regardY: borner(this.#regardY + manie.tangage, -1, 1),
      visage: {
        ...this.#visage,
        ouverture: this.#visage.ouverture * this.#paupiere() * (1 - manie.lourdeur),
      },
      temps: this.#temps,
      registre: this.#naissance >= 1 ? 0 : (1 - this.#naissance) ** 1.6,
    };
  }

  #expression({ danger, proche }: Perception): Expression {
    if (this.#endormi) return 'sommeil';
    if (danger > 0.12) return 'panique';
    if (this.#humeur && this.#humeurRestante > 0) return this.#humeur;
    if (danger > 0 || proche) return 'inquietude';
    if (this.#ennui > ENNUI_AVANT_SOMMEIL + this.#inclinaison * 60) return 'sommeil';
    return 'calme';
  }

  #cligner(dt: number): void {
    if (this.#clin > 0) {
      this.#clin = Math.max(0, this.#clin - dt / DUREE_CLIN);
      return;
    }
    this.#prochainClin -= dt;
    if (this.#prochainClin > 0) return;
    this.#clin = 1;
    const doubleClin = this.#hasard.reel() < 0.18;
    this.#prochainClin = doubleClin ? 0.12 : 2.2 + this.#hasard.reel() * 4.6;
  }

  /** Ouverture due au clignement : 1, puis 0, puis 1. */
  #paupiere(): number {
    return this.#clin === 0 ? 1 : Math.min(1, Math.abs(this.#clin * 2 - 1) * 1.15);
  }

  #rebondir(dt: number): void {
    if (mouvement.reduit) {
      this.#ecrasement = 0;
      this.#vitesseEcrasement = 0;
      return;
    }
    parPetitsPas(dt, (pas) => {
      const acceleration = -RAIDEUR * this.#ecrasement - AMORTI * this.#vitesseEcrasement;
      this.#vitesseEcrasement += acceleration * pas;
      this.#ecrasement = borner(this.#ecrasement + this.#vitesseEcrasement * pas, -0.16, 0.2);
    });
  }

  /** Suit la rotation physique tant qu'il roule, puis ramène doucement le visage à l'endroit. */
  #seRedresser(dt: number, { angle, vitesse }: Perception): void {
    this.#angle += tour(angle - this.#angle);
    this.#repos = vitesse < VITESSE_DE_REPOS ? this.#repos + dt : 0;
    if (this.#repos < REPOS_AVANT_REDRESSEMENT) {
      this.#elan = 0;
      return;
    }
    const ecart = tour(this.#inclinaison - this.#angle - this.#decalage);
    this.#elan += (ecart * 22 - this.#elan * 9.4) * dt;
    this.#elan = borner(this.#elan, -3.2, 3.2);
    this.#decalage += this.#elan * dt;
  }

  /** Posé, calme et sans rien à regarder, il se laisse aller à sa manie ; sinon il l'oublie aussitôt. */
  #seDetendre(dt: number, expression: Expression): void {
    const pose = !mouvement.reduit && expression === 'calme' && this.#repos >= REPOS_AVANT_REDRESSEMENT;
    const cible = pose ? 1 - Math.min(1, Math.hypot(this.#regardX, this.#regardY)) : 0;
    const vitesse = cible > this.#tranquillite ? DETENTE : ATTENTION;
    this.#tranquillite += (cible - this.#tranquillite) * (1 - Math.exp(-dt * vitesse));
  }
}

/** Ramène un angle entre -π et π. */
function tour(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
}
