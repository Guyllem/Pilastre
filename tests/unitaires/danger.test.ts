import { describe, expect, test } from 'vitest';
import { DELAI_DEFAITE, GRACE_LACHER, HAUTEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { avancerDe, deType, partieAvec, pileTropHaute } from './outils.ts';

describe('danger et défaite', () => {
  test('un astre qui reste environ 2 secondes au-dessus de la limite fait perdre', () => {
    const partie = partieAvec(pileTropHaute());
    avancerDe(partie, DELAI_DEFAITE - 0.2);
    expect(partie.finie).toBe(false);
    const evenements = avancerDe(partie, 0.4);
    expect(partie.finie).toBe(true);
    expect(deType(evenements, 'fin')).toHaveLength(1);
  });

  test('le danger monte progressivement de 0 à 1', () => {
    const partie = partieAvec(pileTropHaute());
    expect(partie.danger).toBe(0);
    avancerDe(partie, DELAI_DEFAITE / 2);
    expect(partie.danger).toBeGreaterThan(0.4);
    expect(partie.danger).toBeLessThan(0.6);
  });

  test('un astre qui vient d’être lâché a un sursis', () => {
    const situation = pileTropHaute();
    const partie = partieAvec({
      ...situation,
      astres: situation.astres!.map(([n, x, y, plus]) => [n, x, y, { ...plus, grace: GRACE_LACHER }]),
    });
    avancerDe(partie, GRACE_LACHER - 0.1);
    expect(partie.danger).toBe(0);
    avancerDe(partie, DELAI_DEFAITE - 0.1);
    expect(partie.finie).toBe(false);
    avancerDe(partie, 0.4);
    expect(partie.finie).toBe(true);
  });

  test('un astre tenu ou en pleine chute ne déclenche aucun danger', () => {
    const partie = partieAvec({ courant: 5 });
    avancerDe(partie, 5);
    expect(partie.danger).toBe(0);
    partie.lacher();
    for (let i = 0; i < 180; i++) {
      avancerDe(partie, 1 / 60);
      expect(partie.danger, `image ${i + 1} de la chute`).toBe(0);
    }
    expect(partie.finie).toBe(false);
  });

  test('un passage bref au-dessus de la limite ne fait pas perdre', () => {
    const partie = partieAvec({ astres: [[4, 5, -0.5, { vy: -22 }]] });
    const evenements = avancerDe(partie, 4);
    expect(partie.finie).toBe(false);
    expect(partie.danger).toBe(0);
    expect(deType(evenements, 'fin')).toEqual([]);
  });

  test('la proximité de la limite est signalée avant le danger', () => {
    const bas = partieAvec({ astres: [[4, 5, HAUTEUR - fiche(4).rayon]] });
    avancerDe(bas, 0.1);
    expect(bas.proximite).toBe(0);
    let sommet = HAUTEUR;
    const colonne = ([5, 4, 5, 4, 5, 4, 1] as const).map((niveau) => {
      const { rayon } = fiche(niveau);
      sommet -= 2 * rayon;
      return [niveau, 5, sommet + rayon, { dort: true }] as const;
    });
    expect(sommet, 'le sommet est encore sous la limite').toBeCloseTo(0.56);
    const proche = partieAvec({ astres: colonne });
    avancerDe(proche, 0.1);
    expect(proche.danger).toBe(0);
    expect(proche.proximite).toBeGreaterThan(0.2);
    expect(proche.proximite).toBeLessThan(0.9);
    const haut = partieAvec(pileTropHaute());
    avancerDe(haut, 0.1);
    expect(haut.proximite).toBe(1);
  });

  test('une fois la partie perdue, plus rien ne bouge et plus rien ne s’utilise', () => {
    const partie = partieAvec(pileTropHaute());
    avancerDe(partie, DELAI_DEFAITE + 0.5);
    expect(partie.finie).toBe(true);
    const avant = JSON.stringify(partie.exporter());
    const cible = partie.astres[0]!.id;
    expect(partie.lacher()).toBe(false);
    expect(partie.utiliserMeteorite(cible)).toBe(false);
    expect(partie.utiliserEtoile(cible)).toBe(false);
    expect(partie.utiliserOnde()).toBe(false);
    avancerDe(partie, 1);
    expect(JSON.stringify(partie.exporter())).toBe(avant);
  });
});
