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
 * Ouvre une étiquette par-dessus le jeu. L'élément natif `dialog` garde le clavier à l'intérieur et
 * rend le focus à sa place en se refermant.
 */
export function ouvrirDialogue({ titre, classe = '', contenu = [], actions, quitter, ferme }: Options): HTMLDialogElement {
  const id = `dialogue-${titre.normalize('NFD').replace(/[^a-z]/gi, '')}`;
  const dialogue = el('dialog', { classe: `dialogue ${classe}`, 'aria-labelledby': id });
  const fermer = (apres?: () => void) => {
    dialogue.close();
    dialogue.remove();
    ferme?.();
    apres?.();
  };
  const barre = el(
    'div',
    { classe: 'dialogue-actions' },
    ...actions.map(({ texte, genre = 'neutre', action, reste }) =>
      el('button', { type: 'button', classe: `bouton ${genre}`, sur: { click: () => (reste ? action?.() : fermer(action)) } }, el('span', { texte })),
    ),
  );
  naviguerAuxFleches(barre);
  dialogue.append(
    el(
      'div',
      { classe: 'dialogue-page' },
      el('h2', { id, texte: titre }),
      ...contenu,
      barre,
      quitter
        ? el('button', { type: 'button', classe: 'bouton-icone fermer', 'aria-label': 'Fermer', dessin: ICONES.fermer, sur: { click: () => fermer(quitter) } })
        : null,
    ),
  );
  dialogue.addEventListener('cancel', (evenement) => {
    evenement.preventDefault();
    if (quitter) fermer(quitter);
  });
  document.body.append(dialogue);
  dialogue.showModal();
  (barre.querySelector<HTMLElement>('.principal') ?? barre.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true });
  dialogue.scrollTop = 0;
  return dialogue;
}
