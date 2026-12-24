import { describe, expect, test } from 'vitest';
import {
  ecartAuRecord,
  inscrire,
  lirePalmares,
  record,
  scoreMoyen,
  type ResultatPartie,
} from '../../src/jeu/palmares.ts';
import { PALMARES_VIDE } from './outils.ts';

const resultat = (score: number, plus: Partial<ResultatPartie> = {}): ResultatPartie => ({
  score,
  date: 1_700_000_000_000 + score,
  plusGrand: 6,
  fusions: 10,
  lachers: 25,
  supernovas: 0,
  objetsUtilises: 1,
  duree: 90,
  ...plus,
});

describe('palmarès', () => {
  test('garde les dix meilleures parties, de la meilleure à la moins bonne', () => {
    let palmares = PALMARES_VIDE;
    for (const score of [50, 900, 300, 120, 700, 10, 450, 820, 60, 610, 330, 990]) {
      palmares = inscrire(palmares, resultat(score)).palmares;
    }
    expect(palmares.meilleures.map((m) => m.score)).toEqual([990, 900, 820, 700, 610, 450, 330, 300, 120, 60]);
  });

  test('retient la date et le plus grand astre de chaque partie', () => {
    const { palmares } = inscrire(PALMARES_VIDE, resultat(200, { date: 123, plusGrand: 9 }));
    expect(palmares.meilleures[0]).toEqual({ score: 200, date: 123, plusGrand: 9 });
  });

  test('donne le rang obtenu, ou rien si la partie n’entre pas au tableau', () => {
    let palmares = PALMARES_VIDE;
    for (let i = 1; i <= 10; i++) palmares = inscrire(palmares, resultat(i * 100)).palmares;
    expect(inscrire(palmares, resultat(2000)).rang).toBe(1);
    expect(inscrire(palmares, resultat(550)).rang).toBe(6);
    expect(inscrire(palmares, resultat(50)).rang).toBeNull();
  });

  test('à score égal, la partie la plus ancienne garde sa place', () => {
    const { palmares } = inscrire(PALMARES_VIDE, resultat(300, { date: 1 }));
    const second = inscrire(palmares, resultat(300, { date: 2 }));
    expect(second.rang).toBe(2);
    expect(second.palmares.meilleures.map((m) => m.date)).toEqual([1, 2]);
  });

  test('cumule les statistiques globales', () => {
    let palmares = inscrire(PALMARES_VIDE, resultat(100, { plusGrand: 7, supernovas: 1 })).palmares;
    palmares = inscrire(palmares, resultat(300, { plusGrand: 5, fusions: 30, duree: 200 })).palmares;
    expect(palmares.stats).toEqual({
      parties: 2,
      points: 400,
      fusions: 40,
      lachers: 50,
      supernovas: 1,
      objetsUtilises: 2,
      duree: 290,
      plusGrand: 7,
    });
  });

  test('le score moyen porte sur toutes les parties, et vaut zéro tant qu’aucune n’est comptée', () => {
    const { palmares } = inscrire(inscrire(PALMARES_VIDE, resultat(100)).palmares, resultat(301));
    expect(scoreMoyen(palmares.stats)).toBe(200.5);
    expect(scoreMoyen(PALMARES_VIDE.stats)).toBe(0);
  });

  test('une partie sans aucun point compte dans les statistiques mais pas au tableau', () => {
    const { palmares, rang } = inscrire(PALMARES_VIDE, resultat(0));
    expect(rang).toBeNull();
    expect(palmares.meilleures).toEqual([]);
    expect(palmares.stats.parties).toBe(1);
  });

  test('l’inscription ne modifie pas le palmarès d’origine', () => {
    inscrire(PALMARES_VIDE, resultat(100));
    expect(PALMARES_VIDE.meilleures).toEqual([]);
    expect(PALMARES_VIDE.stats.parties).toBe(0);
  });

  test('le record est la meilleure partie, zéro au premier lancement', () => {
    expect(record(PALMARES_VIDE)).toBe(0);
    expect(record(inscrire(PALMARES_VIDE, resultat(420)).palmares)).toBe(420);
  });

  test.each([
    [500, 0, { type: 'premier' }],
    [500, 300, { type: 'battu', ecart: 200 }],
    [500, 500, { type: 'egale' }],
    [500, 800, { type: 'manque', ecart: 300 }],
    [0, 0, { type: 'aucun' }],
  ] as const)('score %i face à un record de %i', (score, avant, attendu) => {
    expect(ecartAuRecord(score, avant)).toEqual(attendu);
  });
});

describe('lirePalmares', () => {
  test('relit ce qui a été écrit', () => {
    const { palmares } = inscrire(PALMARES_VIDE, resultat(640));
    expect(lirePalmares(JSON.parse(JSON.stringify(palmares)))).toEqual(palmares);
  });

  test('écarte les lignes abîmées et garde les autres', () => {
    const { palmares } = inscrire(PALMARES_VIDE, resultat(640));
    const abime = {
      ...palmares,
      meilleures: [{ score: 'x' }, ...palmares.meilleures, { score: 5, date: 1, plusGrand: 40 }, { score: 9, date: 9e15, plusGrand: 4 }],
    };
    const { meilleures } = lirePalmares(abime);
    expect(meilleures).toEqual(palmares.meilleures);
    for (const { date } of meilleures) expect(() => new Date(date).toISOString()).not.toThrow();
  });

  test('remet en ordre et limite à dix un tableau trafiqué', () => {
    const meilleures = Array.from({ length: 15 }, (_, i) => ({ score: i + 1, date: i, plusGrand: 3 }));
    const lu = lirePalmares({ meilleures, stats: PALMARES_VIDE.stats });
    expect(lu.meilleures.map((m) => m.score)).toEqual([15, 14, 13, 12, 11, 10, 9, 8, 7, 6]);
  });

  test.each([null, 3, 'x', [], {}, { meilleures: 4, stats: null }])('repart de zéro sur %j', (valeur) => {
    expect(lirePalmares(valeur)).toEqual(PALMARES_VIDE);
  });
});
