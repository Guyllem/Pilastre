import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { DELAI_DEFLAGRATION, DELAI_LACHER, HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { Partie } from '../../src/jeu/partie.ts';
import { lireSauvegarde, type SauvegardePartie } from '../../src/jeu/sauvegarde.ts';
import { avancerDe, deType, partieAvec, pileTropHaute } from './outils.ts';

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

/** Ce que la partie montre au joueur, lu sans passer par la sauvegarde. */
const montre = (p: Partie) => ({
  score: p.score,
  objets: { ...p.objets },
  courant: p.courant,
  suivant: p.suivant,
  palier: p.prochainPalier,
  finie: p.finie,
  bilan: { ...p.bilan, duree: 0 },
  astres: p.astres.map(({ id, niveau, chaine, promis, corps }) => ({ id, niveau, chaine, promis, dort: !corps.isAwake() })),
});

/** Ses grandeurs continues, arrondies à l'écriture. */
const mesure = (p: Partie) => [
  p.attente, p.visee, p.onde, p.danger, p.proximite, p.bilan.duree,
  ...p.astres.flatMap((a) => [
    a.x, a.y, Math.cos(a.angle), Math.sin(a.angle), a.vx, a.vy, a.corps.getAngularVelocity(), a.age, a.grace, a.dehors,
  ]),
];

/** Tout sauf les contacts : dans une pile qui bouge, le moteur ne les découvre qu'au pas suivant. */
const horsContacts = (p: Partie) => ({ ...p.exporter(), appuis: [] });

function verifierLaReprise(partie: Partie): Partie {
  const reprise = rouvrir(partie);
  expect(montre(reprise)).toEqual(montre(partie));
  mesure(reprise).forEach((valeur, i) => expect(valeur, `mesure ${i}`).toBeCloseTo(mesure(partie)[i]!, 4));
  expect(horsContacts(reprise)).toEqual(horsContacts(partie));
  return reprise;
}

describe('sauvegarde et reprise', () => {
  test('une partie rouverte montre exactement ce que montrait la partie fermée', () => {
    const partie = partieEntamee(4, 60);
    partie.utiliserMeteorite(partie.astres[0]!.id);
    partie.utiliserOnde();
    partie.viser(7.25);
    partie.lacher();
    avancerDe(partie, 0.2);
    expect(partie.score, 'au-delà du premier palier').toBeGreaterThan(250);
    expect(partie.onde).toBeGreaterThan(0);
    verifierLaReprise(partie);
  });

  test('l’ordre des objets rendus reprend là où il en était', () => {
    const partie = partieAvec({ score: 599, palier: 1, tour: 1, astres: [[1, 3, 11.6], [1, 3.7, 11.6]] });
    const reprise = verifierLaReprise(partie);
    const gagnes = [partie, reprise].map((p) => deType(avancerDe(p, 0.5), 'objetGagne').map(({ objet }) => objet));
    expect(gagnes[0]).toHaveLength(1);
    expect(gagnes[1]).toEqual(gagnes[0]);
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

  test('une pile endormie ne bouge pas à la reprise, même un astre coincé en équilibre', () => {
    const pose = { dort: true };
    const coincee = partieAvec({
      astres: [
        [2, 3.680883, 11.495, pose], [9, 2.74141, 9.173847, pose], [5, 5.077487, 11.015276, pose],
        [6, 7.222058, 10.810784, pose], [4, 0.809082, 11.194078, pose], [4, 9.195785, 10.84102, pose],
      ],
    });
    const naturelle = partieEntamee();
    avancerDe(naturelle, 8);
    for (const partie of [coincee, naturelle]) {
      const reprise = rouvrir(partie);
      expect(reprise.astres.every(({ corps }) => !corps.isAwake())).toBe(true);
      avancerDe(reprise, 2);
      for (const { id, x, y } of partie.astres) {
        const a = reprise.astres.find((b) => b.id === id)!;
        expect(Math.hypot(a.x - x, a.y - y), `astre ${id}`).toBeLessThan(0.001);
      }
    }
  });

  test('une pile encore éveillée ne glisse pas à la reprise : les forces qui la tenaient reviennent avec elle', () => {
    const vraiePile = lireSauvegarde(JSON.parse(readFileSync(new URL('pile-coincee.json', import.meta.url), 'utf8')))!;
    const plusGrandEcart = (sauvegarde: SauvegardePartie) => {
      const reprise = Partie.reprendre(sauvegarde);
      avancerDe(reprise, 2);
      return Math.max(...sauvegarde.astres.map(({ id, x, y }) => {
        const astre = reprise.astres.find((a) => a.id === id)!;
        return Math.hypot(astre.x - x, astre.y - y);
      }));
    };
    expect(vraiePile.astres.some(({ dort }) => !dort)).toBe(true);
    expect(Partie.reprendre(vraiePile).exporter()).toEqual(vraiePile);
    expect(plusGrandEcart({ ...vraiePile, appuis: [] }), 'sans ses forces de contact').toBeGreaterThan(0.4);
    expect(plusGrandEcart(vraiePile)).toBeLessThan(0.001);
  });

  test('fermer entre un contact et la fusion promise ne la fait pas perdre', () => {
    const r = fiche(5).rayon;
    const partie = partieAvec({ astres: [[5, 3, HAUTEUR - r, { age: 0, vx: -1 }], [5, 3 + 2 * r, HAUTEUR - r, { vx: 1 }]] });
    avancerDe(partie, 1 / 30);
    const [a, b] = partie.astres;
    expect(b!.x - a!.x, 'ils se sont déjà quittés').toBeGreaterThan(2 * r + 0.03);
    const reprise = verifierLaReprise(partie);
    avancerDe(reprise, 0.3);
    expect(reprise.astres.map((a) => a.niveau)).toEqual([6]);
  });

  test('fermer pendant l’effondrement d’une supernova n’annule pas son souffle', () => {
    const r = fiche(11).rayon;
    const partie = partieAvec({ astres: [[11, r, HAUTEUR - r], [11, 10 - r, HAUTEUR - r - 4], [4, 9, HAUTEUR - fiche(4).rayon]] });
    let evenements = avancerDe(partie, 1 / 60);
    for (let i = 0; i < 300 && deType(evenements, 'supernova').length === 0; i++) evenements = avancerDe(partie, 1 / 60);
    expect(deType(evenements, 'supernova')).toHaveLength(1);
    avancerDe(partie, 0.2);
    const reprise = verifierLaReprise(partie);
    const [attendue] = deType(avancerDe(partie, DELAI_DEFLAGRATION), 'deflagration');
    expect(deType(avancerDe(reprise, DELAI_DEFLAGRATION), 'deflagration')).toEqual([attendue]);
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

  test('fermer le jeu en plein danger n’offre aucun répit', () => {
    const partie = partieAvec(pileTropHaute());
    avancerDe(partie, 1);
    expect(partie.danger).toBeGreaterThan(0.4);
    const reprise = verifierLaReprise(partie);
    avancerDe(reprise, 1.2);
    expect(reprise.finie).toBe(true);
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

  test('accepte une partie enregistrée avant que le jeu garde les forces de contact', () => {
    expect(lireSauvegarde({ ...saine(), appuis: undefined })).toEqual({ ...saine(), appuis: [] });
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
    ['un contact incomplet', () => ({ ...saine(), appuis: [[1, 2, 3]] })],
    ['un contact avec une paroi inconnue', () => ({ ...saine(), appuis: [[-4, 2, 3, 0]] })],
  ])('%s', (_nom, fabrique) => {
    expect(lireSauvegarde(fabrique())).toBeNull();
  });

  const IMPOSSIBLES = {
    partie: {
      prochainId: -1, score: 1.5, courant: 7, suivant: 0, attente: -1, visee: 11, palier: -1, tour: 0.5, onde: 99, hasard: -1, finie: 'non',
      effondrements: [{ x: 5, y: 6, reste: 9 }], bilan: null, objets: null, astres: 'aucun', appuis: [[1, 2, -3, 0]],
    },
    astre: {
      id: 1.5, niveau: 12, x: 99, y: 99, angle: 'droit', vx: 9999, vy: -9999, va: 1e9, age: -1, grace: -5, dehors: -1, chaine: -1, dort: 1, promis: 'oui',
    },
    bilan: { plusGrand: 0, fusions: -1, lachers: 0.5, supernovas: -1, objetsUtilises: -1, duree: -1 },
  };

  test('aucun champ de la partie n’échappe au contrôle', () => {
    expect(Object.keys(IMPOSSIBLES.partie).sort()).toEqual(Object.keys(saine()).filter((cle) => cle !== 'version').sort());
    for (const [cle, valeur] of Object.entries(IMPOSSIBLES.partie)) {
      expect(lireSauvegarde({ ...saine(), [cle]: valeur }), cle).toBeNull();
    }
  });

  test('aucun champ d’un astre ou du bilan n’échappe au contrôle', () => {
    const [premier, ...autres] = saine().astres;
    expect(Object.keys(IMPOSSIBLES.astre).sort()).toEqual(Object.keys(premier).sort());
    for (const [cle, valeur] of Object.entries(IMPOSSIBLES.astre)) {
      expect(lireSauvegarde({ ...saine(), astres: [{ ...premier, [cle]: valeur }, ...autres] }), cle).toBeNull();
    }
    expect(Object.keys(IMPOSSIBLES.bilan).sort()).toEqual(Object.keys(saine().bilan).sort());
    for (const [cle, valeur] of Object.entries(IMPOSSIBLES.bilan)) {
      expect(lireSauvegarde({ ...saine(), bilan: { ...saine().bilan, [cle]: valeur } }), cle).toBeNull();
    }
  });
});
