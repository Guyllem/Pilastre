import { TOUS_LES_NIVEAUX, fiche, type Niveau } from '../../jeu/niveaux.ts';
import { MAX_PAR_OBJET, OBJETS, palier, type Objet } from '../../jeu/objets.ts';
import type { Partie } from '../../jeu/partie.ts';
import type { DessinAstres } from '../../rendu/astres/contrat.ts';
import { Cadre } from '../../rendu/cadre.ts';
import { Vignette } from '../../rendu/vignette.ts';
import { el } from '../dom.ts';
import { ALLUMETTE, ICONES } from '../icones.ts';
import { accorder, nombre } from '../texte.ts';

/** Nom et effet de chaque objet, partagés par l'écran de jeu et les règles. */
export const TEXTES_DES_OBJETS: Record<Objet, { nom: string; court: string; article: string; effet: string; consigne: string }> = {
  meteorite: {
    nom: 'Météorite',
    court: 'météorite',
    article: 'une météorite',
    effet: 'Détruit l’astre de ton choix.',
    consigne: 'Quel astre détruire ?',
  },
  etoile: {
    nom: 'Étoile filante',
    court: 'étoile',
    article: 'une étoile filante',
    effet: 'Fait grandir l’astre de ton choix d’un niveau.',
    consigne: 'Quel astre faire grandir ?',
  },
  onde: {
    nom: 'Onde gravitationnelle',
    court: 'onde',
    article: 'une onde gravitationnelle',
    effet: 'Secoue toute la boîte pour débloquer des fusions.',
    consigne: '',
  },
};

/** Durée d'affichage d'une annonce, en secondes ; plus courte quand d'autres attendent leur tour. */
const DUREE_ANNONCE = 2.6;
const DUREE_ANNONCE_PRESSEE = 1.5;

interface Actions {
  pause: () => void;
  objet: (objet: Objet) => void;
  annuler: () => void;
}

interface BoutonObjet {
  element: HTMLButtonElement;
  allumettes: HTMLElement[];
}

/** Panneaux qui entourent la boîte : score, ordre des fusions, astre suivant, objets et pause. */
export class EcranPartie {
  readonly element: HTMLElement;
  /** Zone où l'on vise et où l'on lâche ; le canvas y dessine la boîte. */
  readonly zone = el('div', {
    classe: 'zone-jeu',
    tabindex: 0,
    role: 'application',
    'aria-label': 'Boîte des astres. Flèches gauche et droite pour viser, Espace pour lâcher, 1, 2 et 3 pour les objets, Échap pour la pause.',
  });
  /** Emplacement où le canvas dessine l'astre suivant. */
  readonly placeDuSuivant = el('div', { classe: 'ensuite-place', role: 'img' });
  readonly #score = el('output', { classe: 'score-valeur', texte: '0' });
  readonly #unite = el('span', { classe: 'score-unite', texte: 'point' });
  readonly #record = el('p', { classe: 'record' });
  readonly #fusions = new Map<Niveau, { ligne: HTMLElement; vignette: Vignette }>();
  readonly #objets = {} as Record<Objet, BoutonObjet>;
  readonly #palierTexte = el('p', { classe: 'palier-texte' });
  readonly #palierJauge = el('div', { classe: 'palier-jauge', 'aria-hidden': 'true' }, el('span'));
  readonly #consigne = el('div', { classe: 'consigne', hidden: true });
  readonly #consigneTexte = el('p');
  readonly #bandeau = el('p', { classe: 'bandeau', role: 'status' });
  readonly #commandes: HTMLElement[];
  #affiche = { score: 0, cible: 0 };
  /** Plus grand astre mis en avant dans l'ordre des fusions ; `null` avant le premier affichage. */
  #plusGrand: Niveau | 0 | null = null;
  /** Annonces à montrer l'une après l'autre ; la première est à l'écran. */
  #annonces: string[] = [];
  #depuisLAnnonce = 0;

  constructor(dessin: DessinAstres, actions: Actions) {
    const liste = el('ol', { classe: 'fusions', 'aria-label': 'Ordre des fusions, du plus petit au plus grand' });
    for (const niveau of TOUS_LES_NIVEAUX) {
      const vignette = new Vignette(dessin, niveau);
      vignette.element.title = fiche(niveau).nom;
      const ligne = el('li', { style: `--rang:${niveau - 1}` }, vignette.element, el('span', { classe: 'fusions-nom', texte: fiche(niveau).nom }));
      this.#fusions.set(niveau, { ligne, vignette });
      liste.append(ligne);
    }

    const objets = el('div', { classe: 'objets', role: 'group', 'aria-label': 'Objets' });
    OBJETS.forEach((objet, i) => {
      const allumettes = Array.from({ length: MAX_PAR_OBJET }, () => el('span', { classe: 'allumette', dessin: ALLUMETTE }));
      const { nom, effet } = TEXTES_DES_OBJETS[objet];
      const element = el(
        'button',
        { type: 'button', classe: 'objet', 'data-objet': objet, title: `${effet} Touche ${i + 1}.`, sur: { click: () => actions.objet(objet) } },
        el('span', { classe: 'objet-icone', dessin: ICONES[objet] }),
        el('span', { classe: 'objet-nom', texte: nom }),
        el('span', { classe: 'allumettes', 'aria-hidden': 'true' }, ...allumettes),
        el('kbd', { 'aria-hidden': 'true', texte: String(i + 1) }),
      );
      this.#objets[objet] = { element, allumettes };
      objets.append(element);
    });

    this.#consigne.append(
      this.#consigneTexte,
      el('button', { type: 'button', classe: 'bouton neutre', sur: { click: actions.annuler } }, el('span', { texte: 'Annuler' })),
    );

    const pause = el('button', { type: 'button', classe: 'bouton-icone pause', 'aria-label': 'Pause', title: 'Pause (Échap)', dessin: ICONES.pause, sur: { click: actions.pause } });
    const panneauObjets = el('div', { classe: 'panneau-objets' }, objets, el('div', { classe: 'palier' }, this.#palierTexte, this.#palierJauge));
    this.#commandes = [pause, panneauObjets, this.zone];

    this.element = el(
      'section',
      { classe: 'partie', 'aria-label': 'Partie en cours', style: `--proportions:${Cadre.PROPORTIONS}` },
      el('div', { classe: 'panneau-score' }, el('p', { classe: 'score' }, this.#score, this.#unite), this.#record),
      liste,
      this.zone,
      pause,
      el('div', { classe: 'ensuite' }, el('p', { texte: 'Ensuite' }), this.placeDuSuivant),
      panneauObjets,
      this.#consigne,
      this.#bandeau,
    );
  }

  /** Remet l'écran sur l'état d'une partie, sans animation. */
  montrer(partie: Partie, record: number): void {
    this.#affiche = { score: partie.score, cible: partie.score };
    this.#plusGrand = null;
    for (const { element } of Object.values(this.#objets)) element.classList.remove('gagne', 'refuse');
    this.#taireLesAnnonces();
    this.viser(null);
    this.rafraichir(partie, record);
    this.#ecrireLeScore();
  }

  /** Recopie l'état de la partie dans les panneaux. */
  rafraichir(partie: Partie, record: number): void {
    this.#affiche.cible = partie.score;
    this.#record.textContent = record > 0 ? `Record : ${nombre(Math.max(record, partie.score))}` : 'Premier record à établir';
    this.#record.classList.toggle('battu', record > 0 && partie.score > record);
    for (const commande of this.#commandes) commande.inert = partie.finie;
    if (partie.finie) this.#taireLesAnnonces();
    this.placeDuSuivant.setAttribute('aria-label', fiche(partie.suivant).nom);

    const atteint = partie.bilan.lachers > 0 ? partie.bilan.plusGrand : 0;
    if (atteint !== this.#plusGrand) {
      for (const [niveau, { ligne, vignette }] of this.#fusions) {
        ligne.classList.toggle('atteint', niveau <= atteint);
        ligne.classList.toggle('plus-grand', niveau === atteint);
        if (niveau === atteint && this.#plusGrand) vignette.ressentir('joie', 2);
      }
      this.#plusGrand = atteint;
    }

    for (const objet of OBJETS) {
      const { element, allumettes } = this.#objets[objet];
      const reste = partie.objets[objet];
      allumettes.forEach((allumette, i) => allumette.classList.toggle('neuve', i < reste));
      element.classList.toggle('epuise', reste === 0);
      const { nom, effet } = TEXTES_DES_OBJETS[objet];
      element.setAttribute('aria-label', `${nom}, ${accorder(reste, 'exemplaire')}. ${effet}`);
    }

    const { points, objet } = partie.prochainPalier;
    const depart = pointsDuPalierPrecedent(points);
    this.#palierTexte.textContent = objet
      ? `Prochaine ${TEXTES_DES_OBJETS[objet].court} à ${accorder(points, 'point')}`
      : 'Réserves pleines';
    this.#palierJauge.style.setProperty('--avancement', String(Math.min(1, (partie.score - depart) / (points - depart))));
  }

  /** Affiche ou retire la consigne de visée d'un objet. */
  viser(objet: Objet | null): void {
    this.element.classList.toggle('en-visee', objet !== null);
    this.#consigne.hidden = objet === null;
    if (objet) this.#consigneTexte.textContent = TEXTES_DES_OBJETS[objet].consigne;
    for (const o of OBJETS) this.#objets[o].element.classList.toggle('actif', o === objet);
  }

  /** Message bref au-dessus de la boîte. S'il y en a plusieurs, chacun attend son tour. */
  annoncer(texte: string): void {
    if (this.#annonces.includes(texte)) return;
    this.#annonces.push(texte);
    if (this.#annonces.length === 1) this.#montrerLAnnonce();
  }

  /** Message en réponse à un geste du joueur : il passe devant tout le reste. */
  prevenir(texte: string): void {
    this.#annonces[0] = texte;
    this.#montrerLAnnonce();
  }

  #taireLesAnnonces(): void {
    this.#annonces = [];
    this.#montrerLAnnonce();
  }

  #montrerLAnnonce(): void {
    this.#depuisLAnnonce = 0;
    const texte = this.#annonces[0];
    if (texte) this.#bandeau.textContent = texte;
    this.#bandeau.classList.toggle('visible', texte !== undefined);
  }

  /** Attire l'œil sur un objet : gagné, ou refusé. */
  signaler(objet: Objet, effet: 'gagne' | 'refuse'): void {
    const { element } = this.#objets[objet];
    element.classList.remove('gagne', 'refuse');
    void element.offsetWidth;
    element.classList.add(effet);
  }

  avancer(dt: number): void {
    this.#depuisLAnnonce += dt;
    if (this.#annonces.length > 0 && this.#depuisLAnnonce > (this.#annonces.length > 1 ? DUREE_ANNONCE_PRESSEE : DUREE_ANNONCE)) {
      this.#annonces.shift();
      this.#montrerLAnnonce();
    }
    const { score, cible } = this.#affiche;
    if (score !== cible) {
      const pas = Math.max(1, Math.ceil(Math.abs(cible - score) * Math.min(1, dt * 11)));
      this.#affiche.score = score < cible ? Math.min(cible, score + pas) : cible;
      this.#ecrireLeScore();
    }
    for (const { vignette } of this.#fusions.values()) vignette.avancer(dt);
  }

  #ecrireLeScore(): void {
    this.#score.textContent = nombre(this.#affiche.score);
    this.#unite.textContent = this.#affiche.score >= 2 ? 'points' : 'point';
  }
}

/** Score auquel commence l'intervalle qui mène au palier donné. */
function pointsDuPalierPrecedent(points: number): number {
  let i = 0;
  while (palier(i) < points) i++;
  return i === 0 ? 0 : palier(i - 1);
}
