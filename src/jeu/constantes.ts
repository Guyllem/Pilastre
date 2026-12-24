/**
 * Dimensions et réglages du monde.
 *
 * Unités : le conteneur fait 10 de large. L'axe y descend ; y = 0 est la ligne limite et
 * y = HAUTEUR le fond. Un astre dépasse la limite quand son sommet passe au-dessus de 0.
 */
export const LARGEUR = 10;
export const HAUTEUR = 12;

/** Nombre de parois. Dans un contact, leurs identifiants vont de -1 à -PAROIS ; ceux des astres sont positifs. */
export const PAROIS = 3;

/** Hauteur du centre de l'astre tenu par le satellite. */
export const Y_LACHER = -1.9;

/** Pas fixe de la simulation, en secondes. */
export const PAS = 1 / 120;

/** Temps entre un lâcher et l'arrivée de l'astre suivant dans le satellite. */
export const DELAI_LACHER = 0.55;

/** Temps passé au-dessus de la limite qui fait perdre la partie. */
export const DELAI_DEFAITE = 2;

/** Un astre qui vient d'être lâché ne compte pas pendant ce temps. */
export const GRACE_LACHER = 1.5;

/** Temps que mettent deux Soleils réunis à s'effondrer avant de souffler leurs voisins. */
export const DELAI_DEFLAGRATION = 0.5;

/** Durée de l'onde gravitationnelle. */
export const DUREE_ONDE = 1.6;
