export interface Reglages {
  /** Volumes de 0 à 1. */
  musique: number;
  effets: number;
  /** `null` tant que le joueur n'a rien choisi : on suit alors la préférence du système. */
  animationsReduites: boolean | null;
}

export const REGLAGES_PAR_DEFAUT: Reglages = { musique: 0.6, effets: 0.8, animationsReduites: null };

/** Relit des réglages venus du disque ; chaque valeur abîmée retombe sur sa valeur par défaut. */
export function lireReglages(v: unknown): Reglages {
  const r = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const volume = (valeur: unknown, defaut: number) =>
    typeof valeur === 'number' && valeur >= 0 && valeur <= 1 ? valeur : defaut;
  return {
    musique: volume(r.musique, REGLAGES_PAR_DEFAUT.musique),
    effets: volume(r.effets, REGLAGES_PAR_DEFAUT.effets),
    animationsReduites:
      typeof r.animationsReduites === 'boolean' ? r.animationsReduites : REGLAGES_PAR_DEFAUT.animationsReduites,
  };
}
