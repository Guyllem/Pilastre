import { describe, expect, test } from 'vitest';
import { DELAI_LACHER, HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { lireSauvegarde } from '../../src/jeu/sauvegarde.ts';
import { avancerDe, partieAvec } from './outils.ts';

function partieEntamee(graine = 4, lachers = 30): Partie {
  const partie = Partie.nouvelle(graine);
  for (let i = 0; i < lachers; i++) {
    partie.viser((i * 3.3) % LARGEUR);
    partie.lacher();
    avancerDe(partie, DELAI_LACHER + 0.02);
  }
  return partie;
}

/** Aller-retour complet par le texte, comme dans le navigateur. */
function rouvrir(partie: Partie): Partie {
  const lue = lireSauvegarde(JSON.parse(JSON.stringify(partie.exporter())));
  expect(lue).not.toBeNull();
  return Partie.reprendre(lue!);
}

describe('sauvegarde et reprise', () => {
  test('une partie rouverte est identique : astres, score, objets, suivant, visée', () => {
    const partie = partieEntamee();
    partie.utiliserMeteorite(partie.astres[0]!.id);
    partie.viser(7.25);
    expect(rouvrir(partie).exporter()).toEqual(partie.exporter());
  });

  test('un astre en pleine chute reprend sa chute, avec sa vitesse', () => {
    const partie = partieAvec({ courant: 3 });
    partie.lacher();
    avancerDe(partie, 0.4);
    const reprise = rouvrir(partie);
    expect(reprise.astres[0]!.vy).toBeGreaterThan(5);
    avancerDe(partie, 2);
    avancerDe(reprise, 2);
    expect(reprise.astres[0]!.x).toBeCloseTo(partie.astres[0]!.x, 2);
    expect(reprise.astres[0]!.y).toBeCloseTo(partie.astres[0]!.y, 2);
  });

  test('une pile au repos ne bouge pas à la reprise', () => {
    const partie = partieEntamee();
    avancerDe(partie, 6);
    const avant = partie.astres.map((a) => [a.id, a.x, a.y] as const);
    const reprise = rouvrir(partie);
    avancerDe(reprise, 2);
    for (const [id, x, y] of avant) {
      const a = reprise.astres.find((b) => b.id === id)!;
      expect(Math.hypot(a.x - x, a.y - y)).toBeLessThan(0.05);
    }
  });

  test('les tirages suivants sont les mêmes qu’on ferme le jeu ou non', () => {
    const partie = partieEntamee(8, 5);
    const reprise = rouvrir(partie);
    const suite = (p: Partie) =>
      Array.from({ length: 8 }, () => {
        p.lacher();
        avancerDe(p, DELAI_LACHER + 0.02);
        return p.suivant;
      });
    expect(suite(reprise)).toEqual(suite(partie));
  });

  test('le compte à rebours du danger et l’onde en cours sont repris', () => {
    const partie = partieAvec({ astres: [[4, 5, HAUTEUR - fiche(4).rayon]] });
    partie.utiliserOnde();
    avancerDe(partie, 0.5);
    const reprise = rouvrir(partie);
    expect(reprise.onde).toBeCloseTo(partie.onde, 5);
    expect(reprise.onde).toBeGreaterThan(0);
  });

  test('les numéros d’astres ne sont jamais réutilisés après une reprise', () => {
    const reprise = rouvrir(partieEntamee());
    const anciens = new Set(reprise.astres.map((a) => a.id));
    avancerDe(reprise, DELAI_LACHER);
    reprise.lacher();
    const nouveaux = reprise.astres.filter((a) => !anciens.has(a.id));
    expect(nouveaux).toHaveLength(1);
    expect(nouveaux[0]!.id).toBeGreaterThan(Math.max(...anciens));
  });
});

describe('lireSauvegarde refuse une sauvegarde abîmée', () => {
  const saine = () => JSON.parse(JSON.stringify(partieEntamee(4, 6).exporter()));

  test('accepte une sauvegarde saine', () => {
    expect(lireSauvegarde(saine())).toEqual(saine());
  });

  test.each([
    ['rien', () => null],
    ['un texte', () => 'bonjour'],
    ['une autre version', () => ({ ...saine(), version: 99 })],
    ['un score négatif', () => ({ ...saine(), score: -5 })],
    ['un score qui n’est pas un nombre', () => ({ ...saine(), score: 'NaN' })],
    ['un niveau impossible', () => ({ ...saine(), suivant: 14 })],
    ['un astre lâchable trop grand', () => ({ ...saine(), courant: 9 })],
    ['trop d’objets', () => ({ ...saine(), objets: { meteorite: 9, etoile: 0, onde: 0 } })],
    ['un objet manquant', () => ({ ...saine(), objets: { meteorite: 1 } })],
    ['des astres absents', () => ({ ...saine(), astres: undefined })],
    ['un astre hors du monde', () => ({ ...saine(), astres: [{ ...saine().astres[0], x: 400 }] })],
    ['une position nulle', () => ({ ...saine(), astres: [{ ...saine().astres[0], y: null }] })],
    ['deux astres de même numéro', () => ({ ...saine(), astres: [saine().astres[0], saine().astres[0]] })],
    ['un numéro d’astre déjà dépassé', () => ({ ...saine(), prochainId: 1 })],
  ])('%s', (_nom, fabrique) => {
    expect(lireSauvegarde(fabrique())).toBeNull();
  });
});
