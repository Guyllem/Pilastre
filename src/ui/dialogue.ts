import { el } from './dom.ts';
import { ICONES } from './icones.ts';
import { naviguerAuxFleches } from './menu.ts';

export interface Action {
  texte: string;
  genre?: 'principal' | 'danger' | 'neutre';
  /** Ce que fait le bouton, une fois le dialogue refermé. */
  action?: () => void;
  /** Laisse le dialogue ouvert, par exemple pour ouvrir un sous-dialogue. */
  reste?: boolean;
  /** Reçoit le clavier à l'ouverture, à la place du bouton principal : le choix qui ne détruit rien. */
  prudent?: boolean;
}

interface Options {
  titre: string;
  classe?: string;
  contenu?: readonly (Node | string)[];
  actions: readonly Action[];
  /** Appelé quand on quitte avec Échap ou la croix. Sans lui, il faut choisir une action. */
  quitter?: () => void;
  /** Appelé à chaque fermeture, quelle qu'en soit la cause. */
  ferme?: () => void;
}

/**
 * Ouvre une étiquette par-dessus le jeu, et rend de quoi la refermer sans rien choisir. L'élément natif
 * `dialog` garde le clavier à l'intérieur et rend le focus à sa place en se refermant.
 *
 * Un double-clic ou une touche maintenue ne compte qu'une fois : le geste qui ouvre une confirmation ne
 * peut pas aussi la valider.
 */
export function ouvrirDialogue({ titre, classe = '', contenu = [], actions, quitter, ferme }: Options): () => void {
  const id = `dialogue-${titre.normalize('NFD').replace(/[^a-z]/gi, '')}`;
  const dialogue = el('dialog', { classe: `dialogue ${classe}`, 'aria-labelledby': id, closedby: quitter ? 'closerequest' : 'none' });
  const fermer = (apres?: () => void) => {
    mesure.disconnect();
    dialogue.close();
    dialogue.remove();
    ferme?.();
    apres?.();
  };
  const unSeulClic = (agir: () => void) => (evenement: MouseEvent) => {
    if (evenement.detail <= 1) agir();
  };
  const boutons = actions.map(({ texte, genre = 'neutre', action, reste }) => {
    const choisir = unSeulClic(() => (reste ? action?.() : fermer(action)));
    return el('button', { type: 'button', classe: `bouton ${genre}`, sur: { click: choisir } }, el('span', { texte }));
  });
  const suite = el('span', { classe: 'dialogue-suite', 'aria-hidden': 'true', hidden: true, dessin: ICONES.retour });
  const barre = el('div', { classe: 'dialogue-actions' }, ...boutons, suite);
  naviguerAuxFleches(barre);
  dialogue.append(
    el(
      'div',
      { classe: 'dialogue-page' },
      el('h2', { id, texte: titre }),
      ...contenu,
      barre,
      quitter
        ? el('button', { type: 'button', classe: 'bouton-icone fermer', 'aria-label': 'Fermer', dessin: ICONES.fermer, sur: { click: unSeulClic(() => fermer(quitter)) } })
        : null,
    ),
  );
  dialogue.addEventListener('keydown', (evenement) => {
    if (evenement.repeat && ['Enter', 'NumpadEnter', 'Escape'].includes(evenement.code)) evenement.preventDefault();
  });
  dialogue.addEventListener('cancel', (evenement) => {
    evenement.preventDefault();
    if (quitter) fermer(quitter);
  });
  /** Annonce la suite tant qu'il reste du texte sous le bord. */
  const guetterLaSuite = () => {
    suite.hidden = dialogue.scrollHeight - dialogue.scrollTop - dialogue.clientHeight < 12;
  };
  const mesure = new ResizeObserver(guetterLaSuite);
  dialogue.addEventListener('scroll', guetterLaSuite, { passive: true });
  document.body.append(dialogue);
  dialogue.showModal();
  mesure.observe(dialogue);
  const premier = actions.findIndex(({ prudent }) => prudent);
  const principal = actions.findIndex(({ genre }) => genre === 'principal');
  boutons[premier >= 0 ? premier : Math.max(0, principal)]!.focus({ preventScroll: true });
  dialogue.scrollTop = 0;
  return () => fermer();
}
