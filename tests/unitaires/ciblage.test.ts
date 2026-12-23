import { describe, expect, test } from 'vitest';
import { cibleInitiale, cibleVoisine } from '../../src/jeu/ciblage.ts';
import { LARGEUR } from '../../src/jeu/constantes.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { avancerDe } from './outils.ts';

type Pile = Parameters<typeof cibleInitiale>[0];

/** Astres qu'aucune suite de flèches ne permet de désigner depuis la première cible. */
function horsDePortee(pile: Pile): number[] {
  const atteints = new Set([cibleInitiale(pile)!]);
  for (const id of atteints) {
    for (const direction of ['gauche', 'droite', 'haut', 'bas'] as const) atteints.add(cibleVoisine(pile, id, direction)!);
  }
  return pile.map(({ id }) => id).filter((id) => !atteints.has(id));
}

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

  test('tous les astres d’une pile sont atteignables, même quand ils ne sont pas alignés', () => {
    const enVrac = [
      [6.71, 11.49], [3.27, 11.62], [8.25, 10.81], [1.79, 10.57], [7.15, 8.95], [9.5, 9.7], [3.07, 9.32], [4.87, 10.31], [0.65, 8.86],
    ].map(([x, y], id) => ({ id, x: x!, y: y! }));
    expect(horsDePortee(pile)).toEqual([]);
    expect(horsDePortee(enVrac)).toEqual([]);
  });

  test('de vraies parties ne produisent aucune pile où un astre serait hors de portée', () => {
    let piles = 0;
    for (let graine = 1; graine <= 12; graine++) {
      const partie = Partie.nouvelle(graine);
      for (let i = 0; i < 45 && !partie.finie; i++) {
        partie.viser((i * 3.7 + graine) % LARGEUR);
        partie.lacher();
        avancerDe(partie, 0.8);
        piles++;
        expect(horsDePortee(partie.astres), `graine ${graine}, lâcher ${i + 1}`).toEqual([]);
      }
    }
    expect(piles).toBeGreaterThan(300);
  });
});
