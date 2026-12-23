import { describe, expect, test } from 'vitest';
import { TOUS_LES_NIVEAUX } from '../../src/jeu/niveaux.ts';
import type { Expression, Visage } from '../../src/rendu/astres/contrat.ts';
import { gonflementDeLaBulle } from '../../src/rendu/astres/visage/accessoires.ts';
import { CARACTERES } from '../../src/rendu/astres/visage/caracteres.ts';
import { visagePour } from '../../src/rendu/astres/visage/expressions.ts';
import { ouvertureDeLOeil } from '../../src/rendu/astres/visage/yeux.ts';

const EXPRESSIONS: readonly Expression[] = [
  'calme', 'joie', 'surprise', 'choc', 'curiosite', 'inquietude', 'panique', 'sommeil',
];
const [LUNE, VENUS] = [2, 5] as const;

/** Visage intermédiaire, à `part` du chemin entre deux expressions. */
function entreDeux(a: Visage, b: Visage, part: number): Visage {
  const visage = { ...a };
  for (const cle of Object.keys(visage) as (keyof Visage)[]) visage[cle] += (b[cle] - a[cle]) * part;
  return visage;
}

describe('la bulle de sommeil de la Lune', () => {
  test('gonfle quand elle dort', () => {
    expect(gonflementDeLaBulle(visagePour(LUNE, 'sommeil'))).toBe(1);
  });

  test('n’apparaît jamais sur un clignement, même en pleine transition', () => {
    const eveillee = EXPRESSIONS.filter((e) => e !== 'sommeil').map((e) => visagePour(LUNE, e));
    for (const a of eveillee) {
      for (const b of eveillee) {
        for (let part = 0; part <= 1; part += 0.1) {
          expect(gonflementDeLaBulle({ ...entreDeux(a, b, part), ouverture: 0 })).toBe(0);
        }
      }
    }
  });
});

describe('le clin d’œil de Vénus', () => {
  const calme = visagePour(VENUS, 'calme');
  const joie = visagePour(VENUS, 'joie');

  test('la joie ne lui ferme qu’un œil', () => {
    expect(ouvertureDeLOeil(joie, CARACTERES[VENUS], -1)).toBeGreaterThan(0.9);
    expect(ouvertureDeLOeil(joie, CARACTERES[VENUS], 1)).toBeLessThan(0.1);
  });

  test('l’œil resté ouvert ne saute pas pendant le passage à la joie', () => {
    let avant = ouvertureDeLOeil(calme, CARACTERES[VENUS], -1);
    for (let part = 0; part <= 1; part += 0.02) {
      const ouverture = ouvertureDeLOeil(entreDeux(calme, joie, part), CARACTERES[VENUS], -1);
      expect(Math.abs(ouverture - avant)).toBeLessThan(0.05);
      avant = ouverture;
    }
  });

  test('les autres gardent les deux yeux pareils, dans la joie comme dans le sommeil', () => {
    for (const niveau of TOUS_LES_NIVEAUX.filter((n) => n !== VENUS)) {
      for (const expression of EXPRESSIONS) {
        const visage = visagePour(niveau, expression);
        for (const cote of [-1, 1] as const) expect(ouvertureDeLOeil(visage, CARACTERES[niveau], cote), `niveau ${niveau}, ${expression}`).toBe(visage.ouverture);
      }
    }
  });
});
