/** Touches qui valident ou referment : les seules dont la répétition automatique peut traverser des écrans. */
const TOUCHES_D_UN_COUP = ['Enter', 'NumpadEnter', 'Escape'];

/**
 * Fait qu'un geste ne compte qu'une fois. Le second clic d'un double-clic et la répétition d'une touche
 * maintenue tombent souvent sur ce que le premier vient d'ouvrir : personne ne les a voulus là. Deux
 * clics rapprochés sur un même réglage, eux, comptent tous les deux.
 *
 * L'écran de fin y échappe, car il ignore les premiers clics : il faut que le joueur puisse insister.
 */
export function ignorerLesGestesDeTrop(): void {
  let precedente: Element | null = null;
  document.addEventListener(
    'click',
    (evenement) => {
      const cible = evenement.target as Element;
      const commande = cible.closest('button, label');
      const insiste = commande === precedente && commande?.matches('label');
      if (evenement.detail < 2 || !commande || insiste || cible.closest('.fin')) {
        precedente = commande;
        return;
      }
      evenement.preventDefault();
      evenement.stopPropagation();
    },
    { capture: true },
  );
  document.addEventListener(
    'keydown',
    (evenement) => {
      if (evenement.repeat && TOUCHES_D_UN_COUP.includes(evenement.code)) evenement.preventDefault();
    },
    { capture: true },
  );
}
