import { describe, expect, test } from 'vitest';
import { DELAI_LACHER, HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { NIVEAU_MAX_LACHABLE, fiche } from '../../src/jeu/niveaux.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { avancerDe, deType, partieAvec } from './outils.ts';

describe('viser et lâcher', () => {
  test('une nouvelle partie propose un astre prêt, un suivant, et part de zéro', () => {
    const partie = Partie.nouvelle(3);
    expect(partie.courant).not.toBeNull();
    expect(partie.suivant).toBeGreaterThanOrEqual(1);
    expect(partie.score).toBe(0);
    expect(partie.astres).toHaveLength(0);
    expect(partie.finie).toBe(false);
    expect(partie.visee).toBe(LARGEUR / 2);
  });

  test('seuls les cinq plus petits astres sont tirés, et tous finissent par sortir', () => {
    const partie = Partie.nouvelle(9);
    const vus = new Set<number>();
    for (let i = 0; i < 60; i++) {
      vus.add(partie.suivant);
      partie.viser((i * 3.1) % LARGEUR);
      partie.lacher();
      avancerDe(partie, DELAI_LACHER + 0.02);
      if (partie.finie) break;
    }
    expect(Math.max(...vus)).toBeLessThanOrEqual(NIVEAU_MAX_LACHABLE);
    expect(vus.size).toBe(NIVEAU_MAX_LACHABLE);
  });

  test('la visée s’arrête aux parois, selon la taille de l’astre tenu', () => {
    const partie = partieAvec({ courant: 5 });
    partie.viser(-50);
    expect(partie.visee).toBeCloseTo(fiche(5).rayon);
    partie.viser(50);
    expect(partie.visee).toBeCloseTo(LARGEUR - fiche(5).rayon);
    partie.viser(4.2);
    expect(partie.visee).toBeCloseTo(4.2);
  });

  test('l’astre lâché tombe à l’endroit visé et se pose au fond', () => {
    const partie = partieAvec({ courant: 3 });
    partie.viser(6.5);
    expect(partie.lacher()).toBe(true);
    expect(partie.astres).toHaveLength(1);
    avancerDe(partie, 2.5);
    const [astre] = partie.astres;
    expect(astre!.niveau).toBe(3);
    expect(astre!.x).toBeCloseTo(6.5, 1);
    expect(astre!.y).toBeCloseTo(HAUTEUR - fiche(3).rayon, 1);
  });

  test('la chute est franche : moins d’une seconde pour toucher le fond', () => {
    const partie = partieAvec({ courant: 3 });
    partie.lacher();
    const impacts = deType(avancerDe(partie, 1), 'impact');
    expect(impacts.length).toBeGreaterThan(0);
  });

  test('l’astre annoncé arrive après un court délai, pas avant', () => {
    const partie = partieAvec({ courant: 2, suivant: 4 });
    partie.lacher();
    expect(partie.courant).toBeNull();
    avancerDe(partie, DELAI_LACHER - 0.05);
    expect(partie.courant).toBeNull();
    avancerDe(partie, 0.1);
    expect(partie.courant).toBe(4);
  });

  test('on ne peut rien lâcher tant que le satellite est vide', () => {
    const partie = partieAvec({ courant: 2 });
    expect(partie.lacher()).toBe(true);
    expect(partie.lacher()).toBe(false);
    expect(partie.astres).toHaveLength(1);
  });

  test('lâcher est annoncé par un événement', () => {
    const partie = partieAvec({ courant: 2 });
    partie.viser(3);
    partie.lacher();
    expect(deType(partie.prendreEvenements(), 'lacher')).toEqual([
      { type: 'lacher', id: partie.astres[0]!.id, niveau: 2, x: 3 },
    ]);
    expect(partie.prendreEvenements()).toEqual([]);
  });

  test('aucun astre ne sort du conteneur, même après des dizaines de lâchers', () => {
    const partie = Partie.nouvelle(12);
    for (let i = 0; i < 80 && !partie.finie; i++) {
      partie.viser((i * 2.3) % LARGEUR);
      partie.lacher();
      avancerDe(partie, DELAI_LACHER + 0.02);
      for (const a of partie.astres) {
        expect(a.x).toBeGreaterThan(a.rayon - 0.08);
        expect(a.x).toBeLessThan(LARGEUR - a.rayon + 0.08);
        expect(a.y).toBeLessThan(HAUTEUR - a.rayon + 0.08);
      }
    }
  });
});
