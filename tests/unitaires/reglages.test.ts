import { describe, expect, test } from 'vitest';
import { REGLAGES_PAR_DEFAUT, lireReglages } from '../../src/jeu/reglages.ts';

describe('réglages', () => {
  test('la musique est plus discrète que les effets par défaut, et rien n’est muet', () => {
    expect(REGLAGES_PAR_DEFAUT.musique).toBeGreaterThan(0);
    expect(REGLAGES_PAR_DEFAUT.effets).toBeGreaterThan(REGLAGES_PAR_DEFAUT.musique);
  });

  test('par défaut, les animations suivent la préférence du système', () => {
    expect(REGLAGES_PAR_DEFAUT.animationsReduites).toBeNull();
  });

  test('chaque réglage abîmé retombe sur sa valeur par défaut, les autres sont gardés', () => {
    expect(lireReglages({ musique: 7, effets: 0.3, animationsReduites: 'oui' })).toEqual({
      ...REGLAGES_PAR_DEFAUT,
      effets: 0.3,
    });
    expect(lireReglages(null)).toEqual(REGLAGES_PAR_DEFAUT);
    expect(lireReglages({ musique: 0, effets: 1, animationsReduites: false })).toEqual({
      musique: 0,
      effets: 1,
      animationsReduites: false,
    });
  });
});
