import type { Niveau } from '../../jeu/niveaux.ts';
import { MAX_PAR_OBJET, OBJETS } from '../../jeu/objets.ts';
import type { DessinAstres } from '../../rendu/astres/contrat.ts';
import { Vignette } from '../../rendu/vignette.ts';
import { el } from '../dom.ts';
import { ICONES } from '../icones.ts';
import { TEXTES_DES_OBJETS } from './partie.ts';

/** Règles du jeu, montrées à la première partie puis à la demande. */
export class ContenuDesRegles {
  readonly noeuds: readonly Node[];
  readonly #vignettes: Vignette[] = [];

  constructor(dessin: DessinAstres) {
    const astre = (niveau: Niveau, taille: number) => {
      const vignette = new Vignette(dessin, niveau, 5 + this.#vignettes.length * 37);
      vignette.element.style.width = `${taille}px`;
      this.#vignettes.push(vignette);
      return vignette.element;
    };
    const signe = (texte: string) => el('span', { classe: 'regle-signe', texte });
    const etape = (illustration: readonly Node[], texte: string) =>
      el('li', {}, el('div', { classe: 'regle-image', 'aria-hidden': 'true' }, ...illustration), el('p', { texte }));
    const touche = (texte: string) => el('kbd', { texte });

    this.noeuds = [
      el(
        'div',
        { classe: 'regles' },
        el(
          'ol',
          { classe: 'regles-etapes' },
          etape([astre(4, 40), signe('+'), astre(4, 40), signe('='), astre(5, 52)], 'Lâche les astres dans la boîte. Deux identiques qui se touchent n’en font plus qu’un, plus grand.'),
          etape([astre(11, 50), signe('+'), astre(11, 50), signe('='), el('span', { classe: 'regle-nova', dessin: ICONES.supernova })], 'Il y en a onze, de Pluton au Soleil. Deux Soleils réunis finissent en supernova.'),
          etape([el('span', { classe: 'regle-grattoir' }, astre(3, 34), astre(6, 54), astre(2, 28))], 'Un astre qui touche le grattoir pendant 2\u00a0secondes, et la partie est perdue.'),
        ),
        el(
          'div',
          { classe: 'regles-cote' },
          el('h3', { texte: 'Trois objets' }),
          el(
            'ul',
            { classe: 'regles-objets' },
            ...OBJETS.map((objet) =>
              el(
                'li',
                {},
                el('span', { classe: 'objet-icone', dessin: ICONES[objet] }),
                el('p', {}, el('strong', { texte: `${TEXTES_DES_OBJETS[objet].nom}. ` }), TEXTES_DES_OBJETS[objet].effet),
              ),
            ),
          ),
          el('p', { texte: `Tu en as un de chaque au départ. Marquer des points en rend d’autres, jusqu’à ${MAX_PAR_OBJET === 3 ? 'trois' : MAX_PAR_OBJET} de chaque.` }),
          el('h3', { texte: 'Commandes' }),
          el(
            'dl',
            { classe: 'regles-touches' },
            el('div', {}, el('dt', { texte: 'Viser' }), el('dd', {}, 'souris, ou ', touche('←'), ' ', touche('→'))),
            el('div', {}, el('dt', { texte: 'Lâcher' }), el('dd', {}, 'clic, ou ', touche('Espace'))),
            el('div', {}, el('dt', { texte: 'Prendre un objet' }), el('dd', {}, 'clic, ou ', touche('1'), ' ', touche('2'), ' ', touche('3'))),
            el('div', {}, el('dt', { texte: 'Choisir sa cible' }), el('dd', {}, 'clic, ou flèches et ', touche('Entrée'))),
            el('div', {}, el('dt', { texte: 'Pause, annuler' }), el('dd', {}, touche('Échap'))),
          ),
        ),
      ),
    ];
  }

  avancer(dt: number): void {
    for (const vignette of this.#vignettes) {
      if (vignette.niveau === 6) vignette.ressentir('panique', 1);
      vignette.avancer(dt);
    }
  }

  liberer(): void {
    for (const vignette of this.#vignettes) vignette.liberer();
  }
}
