import { describe, expect, test } from 'vitest';
import { DELAI_DEFLAGRATION, DELAI_LACHER, HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { POINTS_SUPERNOVA, fiche, type Niveau } from '../../src/jeu/niveaux.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { avancerDe, deType, partieAvec } from './outils.ts';

/** Deux astres du même niveau posés au fond, côte à côte et en contact autour de `x`. */
function paire(niveau: Niveau, x = 5) {
  const r = fiche(niveau).rayon;
  return [
    [niveau, x - r, HAUTEUR - r],
    [niveau, x + r, HAUTEUR - r],
  ] as const;
}

/** La réaction en chaîne la plus courante : un astre repose sur la paire qui va le rejoindre. */
function mercurePoseSurDeuxLunes() {
  const [a, b] = paire(2, 5);
  const r2 = fiche(2).rayon;
  const y = HAUTEUR - r2 - Math.sqrt((r2 + fiche(3).rayon) ** 2 - r2 ** 2);
  return [a, b, [3, 5, y]] as const;
}

/** Deux Soleils en contact : la boîte est trop étroite, le second s'appuie en biais sur le premier. */
function deuxSoleils() {
  const r = fiche(11).rayon;
  const montee = Math.sqrt((2 * r) ** 2 - (LARGEUR - 2 * r) ** 2);
  return [
    [11, r, HAUTEUR - r],
    [11, LARGEUR - r, HAUTEUR - r - montee],
  ] as const;
}

describe('fusions', () => {
  test('deux astres identiques qui se touchent deviennent le suivant, à l’endroit du contact', () => {
    const partie = partieAvec({ astres: paire(4, 5) });
    const [fusion] = deType(avancerDe(partie, 0.05), 'fusion');
    expect(fusion).toMatchObject({ niveau: 5, parents: [1, 2], chaine: 1 });
    expect(fusion!.x).toBeCloseTo(5, 1);
    expect(fusion!.y).toBeCloseTo(HAUTEUR - fiche(4).rayon, 1);
    expect(partie.astres.map((a) => a.niveau)).toEqual([5]);
    expect(partie.astres[0]!.x).toBeCloseTo(5, 1);
  });

  test('deux astres différents ne fusionnent pas', () => {
    const partie = partieAvec({
      astres: [
        [4, 4, HAUTEUR - fiche(4).rayon],
        [5, 4 + fiche(4).rayon + fiche(5).rayon, HAUTEUR - fiche(5).rayon],
      ],
    });
    expect(deType(avancerDe(partie, 1), 'fusion')).toEqual([]);
    expect(partie.astres).toHaveLength(2);
  });

  test('deux astres identiques séparés par un vide ne fusionnent pas', () => {
    const r = fiche(3).rayon;
    const partie = partieAvec({
      astres: [
        [3, 2, HAUTEUR - r],
        [3, 2 + 2 * r + 0.3, HAUTEUR - r],
      ],
    });
    expect(deType(avancerDe(partie, 1), 'fusion')).toEqual([]);
  });

  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const)(
    'la fusion de deux astres de niveau %i rapporte les points du niveau créé',
    (niveau) => {
      const partie = partieAvec({ astres: paire(niveau, 5), score: 100 });
      const [fusion] = deType(avancerDe(partie, 0.05), 'fusion');
      const attendu = fiche((niveau + 1) as Niveau).points;
      expect(fusion!.points).toBe(attendu);
      expect(partie.score).toBe(100 + attendu);
    },
  );

  test('trois astres identiques en contact : une seule fusion, le troisième reste', () => {
    const r = fiche(4).rayon;
    const partie = partieAvec({
      astres: [
        [4, 3, HAUTEUR - r],
        [4, 3 + 2 * r, HAUTEUR - r],
        [4, 3 + 4 * r, HAUTEUR - r],
      ],
    });
    avancerDe(partie, 0.02);
    expect(partie.astres.map((a) => a.niveau).sort()).toEqual([4, 5]);
  });

  test('les réactions en chaîne s’enchaînent une à une et sont comptées', () => {
    const partie = partieAvec({ astres: mercurePoseSurDeuxLunes() });
    const fusions = deType(avancerDe(partie, 1.2), 'fusion');
    expect(fusions.map((f) => [f.niveau, f.chaine])).toEqual([
      [3, 1],
      [4, 2],
    ]);
  });

  test('un astre qui naît n’enchaîne pas instantanément : la chaîne reste visible', () => {
    const partie = partieAvec({ astres: mercurePoseSurDeuxLunes() });
    expect(deType(avancerDe(partie, 0.06), 'fusion')).toHaveLength(1);
  });

  test('un astre qui naît contre son jumeau fusionne avec lui, même si un voisin les écarte aussitôt', () => {
    const partie = partieAvec({ astres: [[8, 2.53, 4.78], [7, 5.63, 5.52], [7, 5.7, 2.681], [1, 4.47, 4.09]] });
    avancerDe(partie, 0.5);
    expect(partie.astres.map((a) => a.niveau).sort((a, b) => a - b)).toEqual([1, 9]);
  });

  test('un contact vu trop tôt pour fusionner est tenu, même si les deux astres s’éloignent', () => {
    const r = fiche(5).rayon;
    const partie = partieAvec({ astres: [[5, 3, HAUTEUR - r, { age: 0, vx: -1 }], [5, 3 + 2 * r, HAUTEUR - r, { vx: 1 }]] });
    avancerDe(partie, 0.3);
    expect(partie.astres.map((a) => a.niveau)).toEqual([6]);
  });

  test('une fusion contre la paroi reste dans le conteneur', () => {
    const r = fiche(9).rayon;
    const partie = partieAvec({
      astres: [
        [9, r, HAUTEUR - r],
        [9, r, HAUTEUR - 3 * r],
      ],
    });
    avancerDe(partie, 0.03);
    const [jupiter] = partie.astres;
    expect(jupiter!.niveau).toBe(10);
    expect(jupiter!.x).toBeGreaterThanOrEqual(jupiter!.rayon - 0.05);
    expect(jupiter!.x).toBeLessThanOrEqual(LARGEUR - jupiter!.rayon + 0.05);
    expect(jupiter!.y).toBeLessThanOrEqual(HAUTEUR - jupiter!.rayon + 0.05);
  });

  test('deux Soleils disparaissent dans une supernova, avec un gros bonus', () => {
    const partie = partieAvec({ astres: deuxSoleils() });
    const evenements = avancerDe(partie, 0.05);
    expect(deType(evenements, 'supernova')).toMatchObject([{ points: POINTS_SUPERNOVA, parents: [1, 2] }]);
    expect(deType(evenements, 'fusion')).toEqual([]);
    expect(partie.astres).toHaveLength(0);
    expect(partie.score).toBe(POINTS_SUPERNOVA);
    expect(partie.bilan.supernovas).toBe(1);
  });

  test('le plus grand astre atteint est retenu', () => {
    const partie = partieAvec({ astres: paire(6, 5) });
    avancerDe(partie, 0.05);
    expect(partie.bilan.plusGrand).toBe(7);
  });

  test('la supernova rapporte aussitôt, puis souffle ses voisins une demi-seconde plus tard', () => {
    const partie = partieAvec({ astres: [...deuxSoleils(), [2, 7.5, HAUTEUR - fiche(2).rayon]] });
    const temoin = partie.astres[2]!;
    const avant = avancerDe(partie, DELAI_DEFLAGRATION - 0.05);
    expect(deType(avant, 'supernova')).toHaveLength(1);
    expect(partie.score).toBe(POINTS_SUPERNOVA);
    expect(deType(avant, 'deflagration')).toEqual([]);
    expect(Math.hypot(temoin.vx, temoin.vy)).toBeLessThan(0.2);

    const apres = avancerDe(partie, 0.1);
    const [nova] = deType(avant, 'supernova');
    expect(deType(apres, 'deflagration')).toEqual([{ type: 'deflagration', x: nova!.x, y: nova!.y }]);
    expect(temoin.vx).toBeGreaterThan(0.5);
    expect(deType(avancerDe(partie, 2), 'deflagration')).toEqual([]);
  });

  test('sur de longues parties, aucun astre ne fusionne deux fois et le score suit les fusions', () => {
    for (const graine of [1, 2, 3]) {
      const partie = Partie.nouvelle(graine);
      const consommes = new Set<number>();
      let points = 0;
      let nombre = 0;
      for (let i = 0; i < 150 && !partie.finie; i++) {
        partie.viser((i * 3.7 + graine) % LARGEUR);
        partie.lacher();
        for (const f of deType(avancerDe(partie, DELAI_LACHER + 0.02), 'fusion')) {
          for (const parent of f.parents) {
            expect(consommes.has(parent)).toBe(false);
            consommes.add(parent);
          }
          expect(partie.astres.some((a) => f.parents.includes(a.id))).toBe(false);
          points += f.points;
          nombre++;
        }
      }
      expect(nombre).toBeGreaterThan(20);
      expect(partie.score).toBe(points);
      expect(partie.bilan.fusions).toBe(nombre);
    }
  });
});
