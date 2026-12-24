import { describe, expect, test } from 'vitest';
import { DUREE_ONDE, HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { MAX_PAR_OBJET, OBJETS, palier } from '../../src/jeu/objets.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { avancerDe, deType, partieAvec, pileTropHaute } from './outils.ts';

const auFond = (niveau: Parameters<typeof fiche>[0]) => HAUTEUR - fiche(niveau).rayon;

describe('les trois objets', () => {
  test('on commence avec un exemplaire de chaque', () => {
    expect(Partie.nouvelle(1).objets).toEqual({ meteorite: 1, etoile: 1, onde: 1 });
  });

  test('la météorite détruit l’astre choisi, et lui seul, sans rapporter de points', () => {
    const partie = partieAvec({ astres: [[4, 2, auFond(4)], [6, 6, auFond(6)]] });
    expect(partie.utiliserMeteorite(2)).toBe(true);
    expect(partie.astres.map((a) => a.id)).toEqual([1]);
    expect(partie.objets.meteorite).toBe(0);
    expect(partie.score).toBe(0);
    expect(deType(partie.prendreEvenements(), 'meteorite')).toMatchObject([{ id: 2, niveau: 6 }]);
  });

  test('l’étoile filante fait évoluer l’astre choisi au niveau supérieur, sur place', () => {
    const partie = partieAvec({ astres: [[4, 5, auFond(4)]] });
    expect(partie.utiliserEtoile(1)).toBe(true);
    const [astre] = partie.astres;
    expect(astre!.niveau).toBe(5);
    expect(astre!.x).toBeCloseTo(5, 1);
    expect(astre!.y).toBeLessThanOrEqual(auFond(5) + 0.01);
    expect(partie.objets.etoile).toBe(0);
    expect(partie.score).toBe(0);
    expect(deType(partie.prendreEvenements(), 'evolution')).toMatchObject([{ ancien: 1, niveau: 5 }]);
  });

  test('l’astre évolué naît le visage droit, même si l’ancien avait roulé', () => {
    const partie = partieAvec({ astres: [[4, 5, auFond(4), { angle: 2.9 }]] });
    partie.utiliserEtoile(1);
    expect(partie.astres[0]!.angle).toBe(0);
  });

  test('un astre évolué peut fusionner avec un voisin devenu identique', () => {
    const partie = partieAvec({
      astres: [[4, 4, auFond(4)], [5, 4 + fiche(4).rayon + fiche(5).rayon, auFond(5)]],
    });
    partie.utiliserEtoile(1);
    expect(deType(avancerDe(partie, 1), 'fusion')).toMatchObject([{ niveau: 6 }]);
  });

  test('l’étoile filante est refusée sur un Soleil, sans perdre l’objet', () => {
    const partie = partieAvec({ astres: [[11, 5, auFond(11)]] });
    expect(partie.utiliserEtoile(1)).toBe(false);
    expect(partie.objets.etoile).toBe(1);
    expect(partie.astres[0]!.niveau).toBe(11);
  });

  test('une cible inconnue ne consomme rien', () => {
    const partie = partieAvec({ astres: [[4, 5, auFond(4)]] });
    expect(partie.utiliserMeteorite(99)).toBe(false);
    expect(partie.utiliserEtoile(99)).toBe(false);
    expect(partie.objets).toEqual({ meteorite: 1, etoile: 1, onde: 1 });
  });

  test('un objet épuisé ne s’utilise plus', () => {
    const partie = partieAvec({
      astres: [[4, 5, auFond(4)]],
      objets: { meteorite: 0, etoile: 0, onde: 0 },
    });
    expect(partie.utiliserMeteorite(1)).toBe(false);
    expect(partie.utiliserEtoile(1)).toBe(false);
    expect(partie.utiliserOnde()).toBe(false);
    expect(partie.astres).toHaveLength(1);
  });

  test('l’onde secoue tout le conteneur, puis le calme revient', () => {
    const depart = [[4, 2, auFond(4)], [6, 5, auFond(6)], [3, 8, auFond(3)]] as const;
    const partie = partieAvec({ astres: depart });
    expect(partie.utiliserOnde()).toBe(true);
    expect(partie.objets.onde).toBe(0);
    const parcours = new Map<number, number>();
    for (let i = 0; i < DUREE_ONDE * 60; i++) {
      const avant = partie.astres.map((a) => [a.id, a.x, a.y] as const);
      partie.avancer(1 / 60);
      for (const [id, x, y] of avant) {
        const a = partie.astres.find((b) => b.id === id)!;
        parcours.set(id, (parcours.get(id) ?? 0) + Math.hypot(a.x - x, a.y - y));
      }
    }
    for (const longueur of parcours.values()) expect(longueur).toBeGreaterThan(0.5);
    avancerDe(partie, 4);
    expect(partie.onde).toBe(0);
    for (const a of partie.astres) expect(Math.hypot(a.vx, a.vy)).toBeLessThan(0.5);
  });

  test('l’onde débloque deux astres identiques retenus tout près l’un de l’autre', () => {
    const r = fiche(5).rayon;
    const partie = partieAvec({ astres: [[5, 3, auFond(5)], [5, 3 + 2 * r + 0.8, auFond(5)]] });
    avancerDe(partie, 1);
    expect(partie.astres).toHaveLength(2);
    partie.utiliserOnde();
    expect(deType(avancerDe(partie, 3), 'fusion')).toHaveLength(1);
  });

  test('l’onde suspend le compte à rebours de la défaite', () => {
    const partie = partieAvec(pileTropHaute());
    avancerDe(partie, 1.7);
    expect(partie.finie).toBe(false);
    partie.utiliserOnde();
    avancerDe(partie, DUREE_ONDE - 0.05);
    expect(partie.finie).toBe(false);
  });

  test('l’onde ne fait sortir personne de la boîte', () => {
    const partie = Partie.nouvelle(5);
    for (let i = 0; i < 45; i++) {
      partie.viser((i * 2.9) % LARGEUR);
      partie.lacher();
      avancerDe(partie, 0.6);
    }
    expect(partie.finie).toBe(false);
    partie.utiliserOnde();
    for (let i = 0; i < DUREE_ONDE * 60; i++) {
      partie.avancer(1 / 60);
      for (const a of partie.astres) {
        expect(a.x).toBeGreaterThan(a.rayon - 0.15);
        expect(a.x).toBeLessThan(LARGEUR - a.rayon + 0.15);
        expect(a.y).toBeLessThan(HAUTEUR - a.rayon + 0.15);
      }
    }
  });

  test('une seule onde à la fois, et jamais dans un conteneur vide', () => {
    expect(partieAvec().utiliserOnde()).toBe(false);
    const partie = partieAvec({
      astres: [[4, 5, auFond(4)]],
      objets: { meteorite: 1, etoile: 1, onde: 2 },
    });
    expect(partie.utiliserOnde()).toBe(true);
    expect(partie.utiliserOnde()).toBe(false);
    expect(partie.objets.onde).toBe(1);
  });
});

describe('regagner des objets', () => {
  const r = fiche(10).rayon;
  const deuxJupiters = [[10, r, HAUTEUR - r], [10, 3 * r, HAUTEUR - r]] as const;

  test('les paliers sont de plus en plus espacés', () => {
    const ecarts = [0, 1, 2, 3, 4, 5].map((i) => palier(i) - (i === 0 ? 0 : palier(i - 1)));
    ecarts.reduce((avant, apres) => {
      expect(apres).toBeGreaterThan(avant);
      return apres;
    });
    expect(palier(0)).toBeGreaterThan(0);
  });

  test('franchir un palier donne l’objet annoncé, une seule fois', () => {
    const partie = partieAvec({ astres: deuxJupiters, score: palier(0) - 1, palier: 0 });
    const annonce = partie.prochainPalier;
    expect(annonce).toEqual({ depart: 0, points: palier(0), objet: OBJETS[0] });
    const gagnes = deType(avancerDe(partie, 0.5), 'objetGagne');
    expect(gagnes).toEqual([{ type: 'objetGagne', objet: annonce.objet }]);
    expect(partie.objets[annonce.objet!]).toBe(2);
    expect(partie.prochainPalier).toEqual({ depart: palier(0), points: palier(1), objet: OBJETS[1] });
  });

  test('un objet déjà au maximum laisse sa place au suivant', () => {
    const partie = partieAvec({
      astres: deuxJupiters,
      score: palier(0) - 1,
      objets: { meteorite: MAX_PAR_OBJET, etoile: 1, onde: 1 },
    });
    expect(partie.prochainPalier.objet).toBe('etoile');
    avancerDe(partie, 0.5);
    expect(partie.objets).toEqual({ meteorite: 3, etoile: 2, onde: 1 });
  });

  test('on n’en a jamais plus de trois, même quand tout est plein', () => {
    const plein = { meteorite: 3, etoile: 3, onde: 3 };
    const partie = partieAvec({ astres: deuxJupiters, score: palier(0) - 1, objets: plein });
    expect(partie.prochainPalier.objet).toBeNull();
    const evenements = avancerDe(partie, 0.5);
    expect(partie.objets).toEqual(plein);
    expect(deType(evenements, 'objetGagne')).toEqual([]);
    expect(partie.prochainPalier.points).toBe(palier(1));
  });

  test('un gros bonus qui franchit plusieurs paliers donne plusieurs objets', () => {
    const rs = fiche(11).rayon;
    const partie = partieAvec({
      astres: [
        [11, rs, HAUTEUR - rs],
        [11, LARGEUR - rs, HAUTEUR - rs - Math.sqrt((2 * rs) ** 2 - (LARGEUR - 2 * rs) ** 2)],
      ],
      score: palier(0) - 1,
    });
    const gagnes = deType(avancerDe(partie, 0.1), 'objetGagne');
    expect(gagnes.length).toBeGreaterThanOrEqual(2);
    expect(new Set(gagnes.map((g) => g.objet)).size).toBe(Math.min(3, gagnes.length));
  });
});
