import { describe, expect, test } from 'vitest';
import { Hasard } from '../../src/jeu/hasard.ts';

describe('hasard', () => {
  test('la même graine redonne la même suite', () => {
    const a = new Hasard(42);
    const b = new Hasard(42);
    const suite = Array.from({ length: 20 }, () => a.entier(5));
    expect(Array.from({ length: 20 }, () => b.entier(5))).toEqual(suite);
    expect(new Set(suite).size).toBeGreaterThan(1);
  });

  test('l’état sauvegardé reprend la suite là où elle en était', () => {
    const a = new Hasard(7);
    a.entier(5);
    a.entier(5);
    const b = new Hasard(a.etat);
    expect(Array.from({ length: 10 }, () => b.entier(5))).toEqual(
      Array.from({ length: 10 }, () => a.entier(5)),
    );
  });

  test('les tirages couvrent tout l’intervalle, à peu près également', () => {
    const h = new Hasard(1);
    const compte = [0, 0, 0, 0, 0];
    for (let i = 0; i < 5000; i++) compte[h.entier(5)]!++;
    for (const c of compte) {
      expect(c).toBeGreaterThan(850);
      expect(c).toBeLessThan(1150);
    }
  });
});
