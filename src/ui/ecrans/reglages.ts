import type { Reglages } from '../../jeu/reglages.ts';
import { el } from '../dom.ts';

interface Options {
  reglages: Reglages;
  /** Valeur effective des animations réduites, préférence du système comprise. */
  animationsReduites: boolean;
  /** Appelé pendant le mouvement d'un curseur, puis une dernière fois avec `fini`. */
  changer: (reglages: Partial<Reglages>, fini: boolean) => void;
  effacer: () => void;
}

/** Curseurs de volume, réduction des animations et effacement des données. */
export function contenuDesReglages({ reglages, animationsReduites, changer, effacer }: Options): Node[] {
  const curseur = (nom: string, cle: 'musique' | 'effets') => {
    const depart = Math.round(reglages[cle] * 100);
    const texte = (valeur: number) => (valeur === 0 ? 'Muet' : `${valeur}\u00a0%`);
    const valeur = el('output', { texte: texte(depart) });
    const entree = el('input', { type: 'range', min: 0, max: 100, step: 5, value: depart, style: `--valeur:${depart}%` });
    const lire = (fini: boolean) => {
      const v = Number(entree.value);
      valeur.textContent = texte(v);
      entree.style.setProperty('--valeur', `${v}%`);
      changer({ [cle]: v / 100 }, fini);
    };
    entree.addEventListener('input', () => lire(false));
    entree.addEventListener('change', () => lire(true));
    return el('label', { classe: 'reglage' }, el('span', { texte: nom }), entree, valeur);
  };

  const interrupteur = el('input', { type: 'checkbox', role: 'switch', checked: animationsReduites });
  interrupteur.addEventListener('change', () => changer({ animationsReduites: interrupteur.checked }, true));

  return [
    el(
      'div',
      { classe: 'reglages' },
      curseur('Musique', 'musique'),
      curseur('Effets', 'effets'),
      el(
        'label',
        { classe: 'reglage bascule' },
        el('span', {}, 'Réduire les animations', el('small', { texte: 'Moins de secousses et de projections.' })),
        interrupteur,
      ),
      el(
        'div',
        { classe: 'reglage effacement' },
        el('span', {}, 'Données', el('small', { texte: 'Scores, statistiques, partie en cours et réglages.' })),
        el('button', { type: 'button', classe: 'bouton neutre', sur: { click: effacer } }, el('span', { texte: 'Tout effacer' })),
      ),
    ),
  ];
}
