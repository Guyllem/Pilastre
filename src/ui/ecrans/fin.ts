import { fiche } from '../../jeu/niveaux.ts';
import type { Ecart } from '../../jeu/palmares.ts';
import type { Partie } from '../../jeu/partie.ts';
import type { DessinAstres } from '../../rendu/astres/contrat.ts';
import { Vignette } from '../../rendu/vignette.ts';
import { el } from '../dom.ts';
import { naviguerAuxFleches } from '../menu.ts';
import { accorder, nombre, phraseEcart, rangEnToutesLettres } from '../texte.ts';

interface Actions {
  rejouer: () => void;
  accueil: () => void;
  scores: () => void;
}

/** Étiquette de fin de partie, posée sur la pile endormie. */
export class EcranFin {
  readonly element: HTMLElement;
  readonly #vignette: Vignette;
  readonly #titre = el('h2', { id: 'titre-fin' });
  readonly #score = el('p', { classe: 'fin-score' });
  readonly #ecart = el('p', { classe: 'fin-ecart' });
  readonly #rang = el('p', { classe: 'fin-detail' });
  readonly #astre = el('p', { classe: 'fin-detail' });
  readonly #rejouer: HTMLButtonElement;

  constructor(dessin: DessinAstres, { rejouer, accueil, scores }: Actions) {
    this.#vignette = new Vignette(dessin, 1);
    this.#vignette.element.classList.add('fin-vignette');
    this.#rejouer = el('button', { type: 'button', classe: 'bouton principal', sur: { click: rejouer } }, el('span', { texte: 'Rejouer' }));
    const actions = el(
      'div',
      { classe: 'dialogue-actions' },
      this.#rejouer,
      el('button', { type: 'button', classe: 'bouton neutre', sur: { click: scores } }, el('span', { texte: 'Scores' })),
      el('button', { type: 'button', classe: 'bouton neutre', sur: { click: accueil } }, el('span', { texte: 'Accueil' })),
    );
    naviguerAuxFleches(actions);
    this.element = el(
      'section',
      { classe: 'fin', 'aria-labelledby': 'titre-fin', hidden: true },
      el('div', { classe: 'dialogue-page' }, this.#vignette.element, this.#titre, this.#score, this.#ecart, this.#rang, this.#astre, actions),
    );
  }

  montrer(partie: Partie, ecart: Ecart, rang: number | null): void {
    const { nomAvecArticle, niveau } = fiche(partie.bilan.plusGrand);
    const record = ecart.type === 'battu' || ecart.type === 'premier';
    this.#vignette.changer(niveau);
    this.#vignette.ressentir('joie', record ? 60 : 3);
    this.#titre.textContent = record ? 'Nouveau record' : 'La boîte est pleine';
    this.#score.replaceChildren(nombre(partie.score), el('span', { texte: partie.score >= 2 ? ' points' : ' point' }));
    this.#ecart.textContent = phraseEcart(ecart);
    this.#rang.textContent = record ? '' : rangEnToutesLettres(rang);
    this.#rang.hidden = this.#rang.textContent === '';
    this.#ecart.classList.toggle('battu', record);
    const nova = partie.bilan.supernovas;
    this.#astre.textContent =
      nova > 0
        ? `Tu as allumé ${accorder(nova, 'supernova')} !`
        : `Plus grand astre atteint : ${nomAvecArticle}`;
    this.element.classList.toggle('record', record);
    this.element.hidden = false;
    this.#rejouer.focus({ preventScroll: true });
  }

  cacher(): void {
    this.element.hidden = true;
  }

  avancer(dt: number): void {
    if (!this.element.hidden) this.#vignette.avancer(dt, 0, 0.1);
  }
}
