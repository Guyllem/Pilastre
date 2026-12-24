import { describe, expect, test } from 'vitest';
import { pointDeChute } from '../../src/jeu/chute.ts';
import { HAUTEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';

const astre = (id: number, x: number, y: number, rayon: number) => ({ id, x, y, rayon });

describe('point de chute', () => {
  test('dans une boîte vide, l’astre ira jusqu’au fond', () => {
    expect(pointDeChute([], 0.8, 4)).toEqual({ y: HAUTEUR - 0.8, touche: null });
  });

  test('au-dessus d’un astre, il s’arrête au contact exact des deux cercles', () => {
    const { y, touche } = pointDeChute([astre(7, 5, 10, 2)], 1, 5.6);
    expect(touche).toBe(7);
    expect(Math.hypot(5 - 5.6, 10 - y)).toBeCloseTo(3, 6);
    expect(y).toBeLessThan(10);
  });

  test('à côté d’un astre, il ne le touche pas', () => {
    expect(pointDeChute([astre(1, 2, 11, 1)], 0.5, 6).touche).toBeNull();
  });

  test('entre plusieurs astres, c’est le premier rencontré qui compte', () => {
    const pile = [astre(1, 5, 11, 1), astre(2, 5, 7, 1), astre(3, 8, 3, 1)];
    expect(pointDeChute(pile, fiche(1).rayon, 5).touche).toBe(2);
  });
});
