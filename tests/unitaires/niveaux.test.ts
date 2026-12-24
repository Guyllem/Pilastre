import { describe, expect, test } from 'vitest';
import { HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import {
  NIVEAU_MAX_LACHABLE,
  POINTS_SUPERNOVA,
  TOUS_LES_NIVEAUX,
  estNiveau,
  fiche,
} from '../../src/jeu/niveaux.ts';

describe('niveaux', () => {
  test('suivent l’ordre demandé, de Pluton au Soleil', () => {
    expect(TOUS_LES_NIVEAUX.map((n) => fiche(n).nom)).toEqual([
      'Pluton', 'Lune', 'Mercure', 'Mars', 'Vénus', 'Terre',
      'Neptune', 'Uranus', 'Saturne', 'Jupiter', 'Soleil',
    ]);
  });

  test('chaque astre est plus grand que le précédent', () => {
    const rayons = TOUS_LES_NIVEAUX.map((n) => fiche(n).rayon);
    expect(rayons).toEqual([...rayons].sort((a, b) => a - b));
    expect(new Set(rayons).size).toBe(11);
  });

  test('une fusion libère toujours de la place', () => {
    for (const n of TOUS_LES_NIVEAUX.slice(0, -1)) {
      const avant = 2 * fiche(n).rayon ** 2;
      const apres = fiche((n + 1) as typeof n).rayon ** 2;
      expect(apres).toBeLessThan(avant);
    }
  });

  test('chaque fusion rapporte plus que la précédente, et la supernova bien davantage', () => {
    const points = TOUS_LES_NIVEAUX.slice(1).map((n) => fiche(n).points);
    points.reduce((avant, apres) => {
      expect(apres).toBeGreaterThan(avant);
      return apres;
    }, 0);
    expect(POINTS_SUPERNOVA).toBeGreaterThan(10 * Math.max(...points));
  });

  test('deux Soleils tiennent ensemble sous la ligne limite', () => {
    const r = fiche(11).rayon;
    const decalage = LARGEUR - 2 * r;
    const hauteur = 2 * r + Math.sqrt((2 * r) ** 2 - decalage ** 2);
    expect(hauteur).toBeLessThan(HAUTEUR);
  });

  test('les cinq plus petits seulement peuvent être lâchés', () => {
    expect(NIVEAU_MAX_LACHABLE).toBe(5);
  });

  test('estNiveau refuse tout ce qui n’est pas un entier de 1 à 11', () => {
    expect([1, 6, 11].every(estNiveau)).toBe(true);
    expect([0, 12, 2.5, NaN, '3', null, undefined].some(estNiveau)).toBe(false);
  });
});
