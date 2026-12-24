import { describe, expect, test } from 'vitest';
import { accorder, dateDePartie, duree, nombre, phraseApogee, phraseEcart, rangEnToutesLettres } from '../../src/ui/texte.ts';

/** Les espaces insécables, fines ou non, comptent comme des espaces simples pour la lecture du test. */
const lisible = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');

describe('textes', () => {
  test('les nombres se lisent à la française', () => {
    expect(lisible(nombre(12480))).toBe('12 480');
    expect(lisible(nombre(0))).toBe('0');
  });

  test('les accords suivent la règle française : le pluriel commence à deux', () => {
    expect(lisible(accorder(0, 'point'))).toBe('0 point');
    expect(lisible(accorder(1, 'point'))).toBe('1 point');
    expect(lisible(accorder(2, 'point'))).toBe('2 points');
    expect(lisible(accorder(3, 'astre lâché', 'astres lâchés'))).toBe('3 astres lâchés');
  });

  test.each([
    [0, '0 s'],
    [42.4, '42 s'],
    [60, '1 min'],
    [754, '13 min'],
    [3600, '1 h 00'],
    [11_100, '3 h 05'],
  ])('%i secondes se lisent « %s »', (secondes, attendu) => {
    expect(lisible(duree(secondes))).toBe(attendu);
  });

  test('la date d’une partie donne le jour et l’heure', () => {
    const date = new Date(2026, 11, 23, 21, 4).getTime();
    expect(lisible(dateDePartie(date))).toBe('23 déc. 2026 à 21:04');
  });

  test('l’écart au record se dit en une phrase', () => {
    expect(lisible(phraseEcart({ type: 'battu', ecart: 1320 }))).toBe('Record battu de 1 320 points');
    expect(lisible(phraseEcart({ type: 'manque', ecart: 1 }))).toBe('À 1 point du record');
    expect(phraseEcart({ type: 'egale' })).toBe('Record égalé, au point près');
    expect(phraseEcart({ type: 'premier' })).toBe('Premier score inscrit');
    expect(phraseEcart({ type: 'aucun' })).toBe('Aucune fusion cette fois');
  });

  test('le rang se dit en toutes lettres courtes', () => {
    expect(rangEnToutesLettres(1)).toBe('Meilleure partie');
    expect(rangEnToutesLettres(2)).toBe('2e meilleure partie');
    expect(rangEnToutesLettres(null)).toBe('');
  });
});

test('le plus grand astre atteint est toujours nommé, supernova comprise', () => {
  const lisible = (texte: string) => texte.replaceAll('\u00a0', ' ');
  expect(lisible(phraseApogee(9, 0))).toBe('Plus grand astre atteint : Saturne');
  expect(lisible(phraseApogee(2, 0))).toBe('Plus grand astre atteint : la Lune');
  expect(lisible(phraseApogee(11, 1))).toBe('Plus grand astre atteint : le Soleil, et 1 supernova');
  expect(lisible(phraseApogee(11, 3))).toBe('Plus grand astre atteint : le Soleil, et 3 supernovas');
});
