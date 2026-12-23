import { fiche, type Niveau } from '../../jeu/niveaux.ts';
import type { DessinAstres } from '../../rendu/astres/contrat.ts';
import { Vignette } from '../../rendu/vignette.ts';
import { el } from '../dom.ts';
import { POINT_DU_I, logoSvg } from '../logo.ts';
import { naviguerAuxFleches } from '../menu.ts';
import { accorder } from '../texte.ts';

interface Actions {
  reprendre: () => void;
  nouvelle: () => void;
  scores: () => void;
  regles: () => void;
  reglages: () => void;
}

const PLUTON: Niveau = 1;

/** Accueil : une étiquette à deux cases, le nom et les actions d'un côté, la pile vivante de l'autre. */
export class EcranAccueil {
  readonly element: HTMLElement;
  /** Case dans laquelle le canvas dessine la pile. */
  readonly pile = el('div', { classe: 'accueil-pile' });
  readonly #menu = el('nav', { classe: 'menu', 'aria-label': 'Menu principal' });
  readonly #alerte = el('p', {
    classe: 'accueil-alerte',
    hidden: true,
    texte: 'Ce navigateur refuse d’enregistrer des données : la partie et les scores seront perdus à la fermeture.',
  });
  readonly #nomDAstre = el('p', { classe: 'nom-astre', 'aria-hidden': 'true' });
  readonly #pluton: Vignette;
  readonly #actions: Actions;
  /** Score de la partie proposée à la reprise ; `undefined` avant le premier affichage. */
  #scoreEnCours: number | null | undefined;

  constructor(dessin: DessinAstres, actions: Actions) {
    this.#actions = actions;
    this.#pluton = new Vignette(dessin, PLUTON);
    this.#pluton.element.classList.add('logo-point');
    this.#pluton.element.style.cssText = `left:${POINT_DU_I.x * 100}%;top:${POINT_DU_I.y * 100}%;width:${POINT_DU_I.rayon * 200}%`;
    naviguerAuxFleches(this.#menu);
    this.pile.append(this.#nomDAstre);
    this.element = el(
      'section',
      { classe: 'accueil', 'aria-label': 'Accueil' },
      el(
        'div',
        { classe: 'accueil-texte' },
        el('h1', { classe: 'logo' }, el('span', { classe: 'lecture', texte: 'Pilastre' }), el('span', { dessin: logoSvg() }), this.#pluton.element),
        this.#menu,
        this.#alerte,
        el('p', { classe: 'mention', texte: 'Contenu moyen : 11 astres' }),
      ),
      this.pile,
    );
  }

  /**
   * Met le menu à jour : on propose de reprendre quand une partie attend. Les boutons ne sont refaits que
   * s'ils changent : une autre fenêtre qui joue ne doit ni leur prendre le focus, ni avaler un clic.
   */
  rafraichir(scoreEnCours: number | null, stockageDisponible: boolean): void {
    this.#alerte.hidden = stockageDisponible;
    const avant = this.#scoreEnCours;
    this.#scoreEnCours = scoreEnCours;
    if (avant === scoreEnCours) return;
    const detail = this.#menu.querySelector('.principal small');
    if (detail && scoreEnCours !== null) detail.textContent = accorder(scoreEnCours, 'point');
    else this.#composerLeMenu(scoreEnCours);
  }

  #composerLeMenu(scoreEnCours: number | null): void {
    const { reprendre, nouvelle, scores, regles, reglages } = this.#actions;
    const bouton = (texte: string, classe: string, click: () => void, detail?: string) =>
      el('button', { type: 'button', classe, sur: { click } }, el('span', { texte }), detail ? el('small', { texte: detail }) : null);
    this.#menu.replaceChildren(
      ...(scoreEnCours === null
        ? [bouton('Jouer', 'bouton principal', nouvelle)]
        : [
            bouton('Reprendre la partie', 'bouton principal', reprendre, accorder(scoreEnCours, 'point')),
            bouton('Nouvelle partie', 'lien', nouvelle),
          ]),
      bouton('Scores', 'lien', scores),
      bouton('Règles', 'lien', regles),
      bouton('Réglages', 'lien', reglages),
    );
  }

  /** Donne le focus à l'action principale. */
  prendreLeFocus(): void {
    this.#menu.querySelector<HTMLElement>('.principal')?.focus();
  }

  /** Affiche le nom de l'astre survolé, centré sur un point de la case, ou rien. */
  nommer(survole: { niveau: Niveau; x: number; y: number } | null): void {
    this.#nomDAstre.classList.toggle('visible', survole !== null);
    if (!survole) return;
    this.#nomDAstre.textContent = fiche(survole.niveau).nom;
    this.#nomDAstre.style.transform = `translate(${survole.x}px, ${survole.y}px) translate(-50%, -50%)`;
  }

  avancer(dt: number, pointeur: { x: number; y: number } | null): void {
    const { left, top, width } = this.#pluton.element.getBoundingClientRect();
    const dx = pointeur ? pointeur.x - left - width / 2 : 0;
    const dy = pointeur ? pointeur.y - top - width / 2 : 0;
    const distance = Math.hypot(dx, dy) || 1;
    this.#pluton.avancer(dt, (dx / distance) * 0.9, (dy / distance) * 0.9);
  }
}
