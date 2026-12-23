import { describe, expect, test } from 'vitest';
import { cibleInitiale, cibleVoisine } from '../../src/jeu/ciblage.ts';

const pile = [
  { id: 1, x: 2, y: 11 },
  { id: 2, x: 5, y: 11 },
  { id: 3, x: 8, y: 11 },
  { id: 4, x: 5, y: 8 },
  { id: 5, x: 5.5, y: 5 },
];

describe('choisir une cible au clavier', () => {
  test('la première cible proposée est l’astre le plus haut, le plus gênant', () => {
    expect(cibleInitiale(pile)).toBe(5);
    expect(cibleInitiale([])).toBeNull();
  });

  test('chaque flèche mène au voisin le plus proche dans cette direction', () => {
    expect(cibleVoisine(pile, 2, 'gauche')).toBe(1);
    expect(cibleVoisine(pile, 2, 'droite')).toBe(3);
    expect(cibleVoisine(pile, 2, 'haut')).toBe(4);
    expect(cibleVoisine(pile, 5, 'bas')).toBe(4);
  });

  test('au bord de la pile, la cible ne change pas', () => {
    expect(cibleVoisine(pile, 1, 'gauche')).toBe(1);
    expect(cibleVoisine(pile, 5, 'haut')).toBe(5);
  });

  test('sans cible en cours, ou si elle a disparu, on repart de la première', () => {
    expect(cibleVoisine(pile, null, 'gauche')).toBe(5);
    expect(cibleVoisine(pile, 99, 'bas')).toBe(5);
    expect(cibleVoisine([], null, 'bas')).toBeNull();
  });

  test('tous les astres d’une pile sont atteignables', () => {
    const atteints = new Set([5]);
    let nouveaux = [5];
    while (nouveaux.length) {
      nouveaux = nouveaux.flatMap((id) =>
        (['gauche', 'droite', 'haut', 'bas'] as const)
          .map((d) => cibleVoisine(pile, id, d)!)
          .filter((c) => !atteints.has(c) && atteints.add(c)),
      );
    }
    expect(atteints.size).toBe(pile.length);
  });
});
