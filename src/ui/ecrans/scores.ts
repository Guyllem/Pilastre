import { fiche } from '../../jeu/niveaux.ts';
import { scoreMoyen, type Palmares } from '../../jeu/palmares.ts';
import type { DessinAstres } from '../../rendu/astres/contrat.ts';
import { Vignette } from '../../rendu/vignette.ts';
import { el } from '../dom.ts';
import { ICONES } from '../icones.ts';
import { dateDePartie, duree, nombre } from '../texte.ts';

/** Les dix meilleures parties et les statistiques de toutes les parties jouées. */
export class EcranScores {
  readonly element: HTMLElement;
  readonly #dessin: DessinAstres;
  readonly #contenu = el('div', { classe: 'scores-contenu' });
  readonly #jouer: () => void;
  readonly #retour: HTMLButtonElement;
  #vignettes: Vignette[] = [];

  constructor(dessin: DessinAstres, { retour, jouer }: { retour: () => void; jouer: () => void }) {
    this.#dessin = dessin;
    this.#jouer = jouer;
    this.#retour = el('button', { type: 'button', classe: 'bouton-icone', 'aria-label': 'Retour à l’accueil', dessin: ICONES.retour, sur: { click: retour } });
    this.element = el(
      'section',
      { classe: 'scores', 'aria-labelledby': 'titre-scores' },
      el('header', { classe: 'scores-tete' }, this.#retour, el('h2', { id: 'titre-scores', texte: 'Scores' })),
      this.#contenu,
    );
  }

  /** Remplit l'écran ; `nouvelle` est la date de la partie à mettre en avant. */
  montrer({ meilleures, stats }: Palmares, nouvelle: number | null): void {
    for (const vignette of this.#vignettes) vignette.liberer();
    this.#vignettes = [];
    if (stats.parties === 0 && meilleures.length === 0) {
      this.#contenu.replaceChildren(
        el(
          'div',
          { classe: 'scores-vide' },
          this.#vignette(2),
          el('p', { texte: 'Aucune partie terminée pour l’instant. Tes dix meilleures s’afficheront ici, avec leur date.' }),
          el('button', { type: 'button', classe: 'bouton principal', sur: { click: this.#jouer } }, el('span', { texte: 'Jouer' })),
        ),
      );
      this.#retour.focus({ preventScroll: true });
      return;
    }
    this.#contenu.replaceChildren(
      el(
        'div',
        {},
        meilleures.length === 0 && el('p', { texte: 'Aucune partie n’a encore marqué de point.' }),
        meilleures.length > 0 && el(
          'table',
          {},
          el('caption', { texte: meilleures.length > 1 ? `Les ${meilleures.length} meilleures parties` : 'La meilleure partie' }),
          el('thead', { classe: 'lecture' }, el('tr', {}, ...['Rang', 'Plus grand astre', 'Score', 'Date'].map((texte) => el('th', { scope: 'col', texte })))),
          el(
            'tbody',
            {},
            ...meilleures.map(({ score, date, plusGrand }, i) =>
              el(
                'tr',
                { classe: date === nouvelle ? 'nouvelle' : '' },
                el('td', { classe: 'scores-rang', texte: String(i + 1) }),
                el('td', { classe: 'scores-astre' }, this.#vignette(plusGrand), el('span', { texte: fiche(plusGrand).nom })),
                el('td', { classe: 'scores-points', texte: nombre(score) }),
                el('td', { classe: 'scores-date' }, el('time', { datetime: new Date(date).toISOString(), texte: dateDePartie(date) })),
              ),
            ),
          ),
        ),
      ),
      el(
        'div',
        { classe: 'scores-stats' },
        el('h3', { texte: 'Toutes les parties' }),
        el(
          'dl',
          {},
          ...(
            [
              ['Parties jouées', nombre(stats.parties)],
              ['Score moyen', nombre(scoreMoyen(stats))],
              ['Plus grand astre', stats.plusGrand ? fiche(stats.plusGrand).nom : 'aucun'],
              ['Astres lâchés', nombre(stats.lachers)],
              ['Fusions', nombre(stats.fusions)],
              ['Supernovas', nombre(stats.supernovas)],
              ['Objets utilisés', nombre(stats.objetsUtilises)],
              ['Temps de jeu', duree(stats.duree)],
            ] as const
          ).map(([nom, valeur]) => el('div', {}, el('dt', { texte: nom }), el('dd', { texte: valeur }))),
        ),
      ),
    );
    this.#retour.focus({ preventScroll: true });
  }

  avancer(dt: number): void {
    for (const vignette of this.#vignettes) vignette.avancer(dt);
  }

  #vignette(niveau: Parameters<typeof fiche>[0]): HTMLElement {
    const vignette = new Vignette(this.#dessin, niveau, 17 + this.#vignettes.length * 29);
    this.#vignettes.push(vignette);
    return vignette.element;
  }
}
