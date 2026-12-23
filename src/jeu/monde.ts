import { Box, Circle, World, type Body } from 'planck';
import { HAUTEUR, LARGEUR, PAS } from './constantes.ts';
import { fiche, type Niveau } from './niveaux.ts';
import type { Appui, AstreSauve } from './sauvegarde.ts';

const GRAVITE = 38;
const FROTTEMENT = 0.35;
const FROTTEMENT_PAROIS = 0.25;
const REBOND = 0.14;
const FREIN_ROTATION = 0.7;
const ITERATIONS_VITESSE = 10;
const ITERATIONS_POSITION = 6;

/** Vitesse de choc à partir de laquelle un impact se voit et s'entend, et vitesse d'un choc maximal. */
const CHOC_MIN = 2.5;
const CHOC_MAX = 26;

/** Un astre présent dans le conteneur : son rôle dans le jeu et son corps physique. */
export class AstreEnJeu {
  readonly id: number;
  readonly niveau: Niveau;
  readonly rayon: number;
  readonly corps: Body;
  age: number;
  grace: number;
  dehors: number;
  readonly chaine: number;
  /** Astre identique déjà touché alors que l'un des deux était trop jeune pour fusionner. */
  promis: number | null;
  /** Position au pas précédent, pour un affichage fluide entre deux pas de simulation. */
  xAvant: number;
  yAvant: number;
  angleAvant: number;

  constructor(donnees: AstreSauve, corps: Body) {
    this.id = donnees.id;
    this.niveau = donnees.niveau;
    this.rayon = fiche(donnees.niveau).rayon;
    this.corps = corps;
    this.age = donnees.age;
    this.grace = donnees.grace;
    this.dehors = donnees.dehors;
    this.chaine = donnees.chaine;
    this.promis = donnees.promis;
    this.xAvant = donnees.x;
    this.yAvant = donnees.y;
    this.angleAvant = donnees.angle;
  }

  get x(): number {
    return this.corps.getPosition().x;
  }
  get y(): number {
    return this.corps.getPosition().y;
  }
  get angle(): number {
    return this.corps.getAngle();
  }
  get vx(): number {
    return this.corps.getLinearVelocity().x;
  }
  get vy(): number {
    return this.corps.getLinearVelocity().y;
  }

  /** Ajoute une vitesse au corps et le réveille. */
  pousser(dvx: number, dvy: number): void {
    this.corps.setAwake(true);
    this.corps.setLinearVelocity({ x: this.vx + dvx, y: this.vy + dvy });
  }

  /** Applique une accélération pendant le pas à venir. */
  accelerer(ax: number, ay: number): void {
    const masse = this.corps.getMass();
    this.corps.applyForceToCenter({ x: ax * masse, y: ay * masse }, true);
  }

  /** Position et angle à afficher entre les deux derniers pas (`fraction` de 0 à 1). */
  apparence(fraction: number): { x: number; y: number; angle: number } {
    return {
      x: this.xAvant + (this.x - this.xAvant) * fraction,
      y: this.yAvant + (this.y - this.yAvant) * fraction,
      angle: this.angleAvant + tour(this.angle - this.angleAvant) * fraction,
    };
  }

  exporter(): AstreSauve {
    return {
      id: this.id,
      niveau: this.niveau,
      x: arrondir(this.x),
      y: arrondir(this.y),
      angle: arrondir(tour(this.angle)),
      vx: arrondir(this.vx),
      vy: arrondir(this.vy),
      va: arrondir(this.corps.getAngularVelocity()),
      age: arrondir(this.age),
      grace: arrondir(this.grace),
      dehors: arrondir(this.dehors),
      chaine: this.chaine,
      dort: !this.corps.isAwake(),
      promis: this.promis,
    };
  }
}

/** Ramène un angle entre -π et π. */
function tour(angle: number): number {
  return angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
}

/** Arrondit au millionième : une partie exportée, relue puis réexportée reste identique. */
function arrondir(valeur: number): number {
  return Math.round(valeur * 1e6) / 1e6 + 0;
}

export interface Choc {
  astre: AstreEnJeu;
  autre: AstreEnJeu | null;
  force: number;
  x: number;
  y: number;
}

/** Le conteneur et la physique des astres, sans aucune règle du jeu. Le fond est à y = `hauteur`. */
export class Monde {
  readonly #monde = new World({ gravity: { x: 0, y: GRAVITE } });
  readonly #astres = new Map<number, AstreEnJeu>();
  #chocs: Choc[] = [];

  constructor(largeur = LARGEUR, hauteur = HAUTEUR) {
    const parois = this.#monde.createBody();
    const epaisseur = 2;
    const hautes = 40;
    const ajouter = (id: number, demiLargeur: number, demiHauteur: number, x: number, y: number) =>
      parois.createFixture({
        shape: new Box(demiLargeur, demiHauteur, { x, y }),
        friction: FROTTEMENT_PAROIS,
        userData: id,
      });
    ajouter(-1, largeur, epaisseur, largeur / 2, hauteur + epaisseur);
    ajouter(-2, epaisseur, hautes, -epaisseur, hauteur - hautes);
    ajouter(-3, epaisseur, hautes, largeur + epaisseur, hauteur - hautes);

    this.#monde.on('begin-contact', (contact) => {
      const a = contact.getFixtureA().getBody();
      const b = contact.getFixtureB().getBody();
      const contour = contact.getWorldManifold(null);
      const point = contour?.points[0];
      if (!contour || !point) return;
      const va = a.getLinearVelocity();
      const vb = b.getLinearVelocity();
      const vitesse = (va.x - vb.x) * contour.normal.x + (va.y - vb.y) * contour.normal.y;
      if (vitesse < CHOC_MIN) return;
      const astreA = a.getUserData() as AstreEnJeu | null;
      const astreB = b.getUserData() as AstreEnJeu | null;
      const astre = astreA ?? astreB;
      if (!astre) return;
      this.#chocs.push({
        astre,
        autre: astreA ? astreB : null,
        force: Math.min(1, vitesse / CHOC_MAX),
        x: point.x,
        y: point.y,
      });
    });
  }

  get astres(): readonly AstreEnJeu[] {
    return [...this.#astres.values()];
  }

  trouver(id: number): AstreEnJeu | undefined {
    return this.#astres.get(id);
  }

  ajouter(donnees: AstreSauve): AstreEnJeu {
    const { rayon } = fiche(donnees.niveau);
    const corps = this.#monde.createBody({
      type: 'dynamic',
      position: { x: donnees.x, y: donnees.y },
      angle: donnees.angle,
      linearVelocity: { x: donnees.vx, y: donnees.vy },
      angularVelocity: donnees.va,
      angularDamping: FREIN_ROTATION,
      awake: !donnees.dort,
    });
    corps.createFixture({
      shape: new Circle(rayon),
      /* Densité décroissante : la pile reste stable même quand un Soleil repose sur Pluton. */
      density: rayon ** -0.8,
      friction: FROTTEMENT,
      restitution: REBOND,
      userData: donnees.id,
    });
    const astre = new AstreEnJeu(donnees, corps);
    corps.setUserData(astre);
    this.#astres.set(astre.id, astre);
    return astre;
  }

  /**
   * Remet en place les astres d'une partie enregistrée, avec les forces qui les tenaient.
   *
   * Le moteur ne découvre les contacts, et ne réutilise leurs forces, qu'après un premier pas : on le lui
   * laisse faire, puis tout revient exactement à sa place et ceux qui dormaient se rendorment.
   */
  reprendre(astres: readonly AstreSauve[], appuis: readonly Appui[]): void {
    for (const astre of astres) this.ajouter(astre);
    this.#monde.step(PAS, ITERATIONS_VITESSE, ITERATIONS_POSITION);
    for (const { id, x, y, angle, vx, vy, va } of astres) {
      const { corps } = this.#astres.get(id)!;
      corps.setTransform({ x, y }, angle);
      corps.setLinearVelocity({ x: vx, y: vy });
      corps.setAngularVelocity(va);
    }
    const forces = new Map(appuis.map(([a, b, ...force]) => [`${a} ${b}`, force]));
    for (const { a, b, point } of this.#contacts()) {
      [point.normalImpulse, point.tangentImpulse] = forces.get(`${a} ${b}`) ?? [0, 0];
    }
    for (const { id, dort } of astres) if (dort) this.#astres.get(id)!.corps.setAwake(false);
    this.#chocs = [];
  }

  /** Contacts établis et leurs forces, dans un ordre qui ne dépend que de leurs participants. */
  get appuis(): Appui[] {
    return this.#contacts()
      .sort((c, d) => c.a - d.a || c.b - d.b)
      .map(({ a, b, point }) => [a, b, arrondir(point.normalImpulse), arrondir(point.tangentImpulse)]);
  }

  /** Contacts établis : les identifiants des participants, dans l'ordre croissant, et le point où ils se touchent. */
  #contacts() {
    const contacts = [];
    for (let contact = this.#monde.getContactList(); contact; contact = contact.getNext()) {
      const point = contact.getManifold().points[0];
      if (!contact.isTouching() || !point) continue;
      const [a, b] = [contact.getFixtureA(), contact.getFixtureB()].map((forme) => forme.getUserData() as number);
      contacts.push({ a: Math.min(a!, b!), b: Math.max(a!, b!), point });
    }
    return contacts;
  }

  retirer(astre: AstreEnJeu): void {
    this.#astres.delete(astre.id);
    this.#monde.destroyBody(astre.corps);
  }

  /** Avance d'un pas et rend les chocs notables survenus pendant ce pas. */
  avancer(pas: number): readonly Choc[] {
    for (const astre of this.#astres.values()) {
      astre.xAvant = astre.x;
      astre.yAvant = astre.y;
      astre.angleAvant = astre.angle;
      astre.age += pas;
    }
    this.#chocs = [];
    this.#monde.step(pas, ITERATIONS_VITESSE, ITERATIONS_POSITION);
    return this.#chocs;
  }
}
