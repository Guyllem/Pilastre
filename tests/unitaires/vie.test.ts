import { afterEach, describe, expect, test } from 'vitest';
import { TOUS_LES_NIVEAUX } from '../../src/jeu/niveaux.ts';
import type { Expression, Visage } from '../../src/rendu/astres/contrat.ts';
import { mouvement } from '../../src/rendu/mouvement.ts';
import { VieAstre, type Perception } from '../../src/rendu/vie.ts';
import { VISAGE_NEUTRE } from './toile.ts';

afterEach(() => {
  mouvement.reduit = false;
});

/** Visages d'essai, faciles à reconnaître : un seul réglage change par expression. */
const visagePour = (_niveau: number, expression: Expression): Visage => ({
  ...VISAGE_NEUTRE,
  plisse: expression === 'choc' ? 1 : 0,
  bouche: expression === 'joie' ? 1 : 0,
  goutte: expression === 'panique' ? 1 : 0,
  sourcils: expression === 'inquietude' ? 1 : 0,
  rire: expression === 'sommeil' ? -1 : 0,
  ouverture: expression === 'sommeil' ? 0 : 1,
});

const CALME: Perception = { angle: 0, vitesse: 0, regardX: 0, regardY: 0, danger: 0, proche: false, attentif: false };
const IMAGE = 1 / 60;

function vivre(vie: VieAstre, secondes: number, perception: Partial<Perception> = {}): void {
  for (let t = 0; t < secondes; t += IMAGE) vie.avancer(IMAGE, { ...CALME, ...perception });
}

const creer = (options: Partial<ConstructorParameters<typeof VieAstre>[0]> = {}) =>
  new VieAstre({ niveau: 4, visagePour, graine: 5, ...options });

describe('la vie d’un astre', () => {
  test('après avoir roulé, il se redresse doucement, sans à-coup', () => {
    const vie = creer();
    for (let angle = 0; angle <= 2.6; angle += 0.1) vie.avancer(IMAGE, { ...CALME, vitesse: 6, angle });
    vie.avancer(IMAGE, { ...CALME, vitesse: 6, angle: 2.6 });
    let avant = vie.pose().angle;
    expect(avant).toBeGreaterThan(2.3);
    for (let i = 0; i < 240; i++) {
      vie.avancer(IMAGE, { ...CALME, angle: 2.6 });
      const angle = vie.pose().angle;
      expect(Math.abs(angle - avant)).toBeLessThan(0.08);
      avant = angle;
    }
    expect(Math.abs(Math.atan2(Math.sin(avant), Math.cos(avant)))).toBeLessThan(0.3);
  });

  test('recréé avec un corps déjà tourné, il a tout de suite le visage droit', () => {
    const vie = creer({ angle: 2.6 });
    const depart = vie.pose().angle;
    expect(Math.abs(depart)).toBeLessThan(0.2);
    vivre(vie, 0.4, { angle: 2.6 });
    expect(vie.pose().angle).toBeCloseTo(depart, 2);
  });

  test('en mouvement, il roule exactement comme le veut la physique', () => {
    const vie = creer();
    vivre(vie, 0.1, { vitesse: 6 });
    const depart = vie.pose().angle;
    vie.avancer(IMAGE, { ...CALME, vitesse: 6, angle: 0.5 });
    vie.avancer(IMAGE, { ...CALME, vitesse: 6, angle: 1 });
    expect(vie.pose().angle - depart).toBeCloseTo(1, 5);
  });

  test('un tour complet de l’angle physique ne provoque aucun saut', () => {
    const vie = creer({ angle: 3.1 });
    vie.avancer(IMAGE, { ...CALME, vitesse: 6, angle: 3.1 });
    const avant = vie.pose().angle;
    vie.avancer(IMAGE, { ...CALME, vitesse: 6, angle: -3.1 });
    expect(Math.abs(vie.pose().angle - avant)).toBeLessThan(0.1);
  });

  test('il cligne des yeux de temps en temps, et les garde ouverts le reste du temps', () => {
    const vie = creer();
    let fermes = 0;
    let clignements = 0;
    let ouvert = true;
    const images = 60 * 30;
    for (let i = 0; i < images; i++) {
      vie.avancer(IMAGE, { ...CALME, regardX: 0.2 });
      const { ouverture } = vie.pose().visage;
      if (ouverture < 0.25) {
        fermes++;
        if (ouvert) clignements++;
        ouvert = false;
      } else if (ouverture > 0.6) {
        ouvert = true;
      }
    }
    expect(clignements).toBeGreaterThan(3);
    expect(clignements).toBeLessThan(20);
    expect(fermes / images).toBeLessThan(0.1);
  });

  test('un choc lui fait plisser les yeux et l’écrase, puis tout revient', () => {
    const vie = creer();
    vie.heurter(1, 0);
    let ecrasementMax = 0;
    for (let i = 0; i < 8; i++) {
      vie.avancer(IMAGE, CALME);
      ecrasementMax = Math.max(ecrasementMax, vie.ecrasement);
    }
    expect(vie.pose().visage.plisse).toBeGreaterThan(0.5);
    expect(ecrasementMax).toBeGreaterThan(0.08);
    vivre(vie, 2);
    expect(vie.pose().visage.plisse).toBeLessThan(0.05);
    expect(Math.abs(vie.ecrasement)).toBeLessThan(0.005);
  });

  test('un choc léger ne le fait pas grimacer', () => {
    const vie = creer();
    vie.heurter(0.1, 0);
    vivre(vie, 0.1);
    expect(vie.pose().visage.plisse).toBeLessThan(0.1);
  });

  test('en danger, la panique l’emporte sur la joie', () => {
    const vie = creer();
    vie.ressentir('joie', 5);
    vivre(vie, 0.5);
    expect(vie.pose().visage.bouche).toBeGreaterThan(0.8);
    vivre(vie, 0.5, { danger: 0.6 });
    expect(vie.pose().visage.goutte).toBeGreaterThan(0.8);
    expect(vie.pose().visage.bouche).toBeLessThan(0.2);
  });

  test('près de la limite, il s’inquiète', () => {
    const vie = creer();
    vivre(vie, 0.6, { proche: true });
    expect(vie.pose().visage.sourcils).toBeGreaterThan(0.8);
  });

  test('laissé tranquille longtemps, il s’assoupit, et le moindre choc le réveille', () => {
    const vie = creer();
    vivre(vie, 60);
    expect(vie.pose().visage.rire).toBeLessThan(-0.8);
    vie.heurter(0.4, 0);
    vivre(vie, 1.5);
    expect(vie.pose().visage.rire).toBeGreaterThan(-0.1);
  });

  test('quand quelque chose bouge autour de lui, il se réveille et reste éveillé', () => {
    const vie = creer();
    vivre(vie, 60);
    expect(vie.pose().visage.rire).toBeLessThan(-0.8);
    vivre(vie, 1, { attentif: true });
    expect(vie.pose().visage.rire).toBeGreaterThan(-0.1);
    vivre(vie, 90, { attentif: true });
    expect(vie.pose().visage.rire).toBeGreaterThan(-0.1);
  });

  test('un affichage très lent n’affole pas ses ressorts', () => {
    const vie = creer();
    vie.heurter(1, 0);
    for (let i = 0; i < 30; i++) vie.avancer(0.1, CALME);
    expect(Math.abs(vie.ecrasement)).toBeLessThan(0.01);
  });

  test('les expressions glissent de l’une à l’autre, sans saut', () => {
    const vie = creer();
    vivre(vie, 0.2);
    vie.ressentir('joie', 1);
    let avant = vie.pose().visage.bouche;
    for (let i = 0; i < 30; i++) {
      vie.avancer(IMAGE, CALME);
      const { bouche } = vie.pose().visage;
      expect(Math.abs(bouche - avant)).toBeLessThan(0.4);
      avant = bouche;
    }
    expect(avant).toBeGreaterThan(0.9);
  });

  test('à la naissance, les encres se calent et la taille arrive à 1 en dépassant un peu', () => {
    const vie = creer({ naissance: true });
    expect(vie.pose().registre).toBeGreaterThan(0.8);
    expect(vie.echelle).toBeLessThan(0.7);
    let max = 0;
    for (let i = 0; i < 60; i++) {
      vie.avancer(IMAGE, CALME);
      max = Math.max(max, vie.echelle);
    }
    expect(max).toBeGreaterThan(1.03);
    expect(vie.echelle).toBeCloseTo(1, 3);
    expect(vie.pose().registre).toBe(0);
  });

  test('animations réduites : ni écrasement, ni encres séparées, ni changement d’échelle', () => {
    mouvement.reduit = true;
    const vie = creer({ naissance: true });
    expect(vie.pose().registre).toBe(0);
    expect(vie.echelle).toBe(1);
    vie.heurter(1, 0);
    vivre(vie, 0.1);
    expect(vie.ecrasement).toBe(0);
  });

  test('réduire les animations calme aussitôt un astre déjà en mouvement', () => {
    const vie = creer({ naissance: true });
    vie.heurter(1, 0);
    vivre(vie, 0.05);
    expect(vie.ecrasement).not.toBe(0);
    mouvement.reduit = true;
    vie.avancer(IMAGE, CALME);
    expect(vie.ecrasement).toBe(0);
    expect(vie.echelle).toBe(1);
    expect(vie.pose().registre).toBe(0);
  });

  describe('ses manies', () => {
    /** Ampleur du mouvement de tête sur dix secondes, regard et inclinaison confondus. */
    function agitation(vie: VieAstre, perception: Partial<Perception> = {}): number {
      const releves: number[][] = [];
      for (let i = 0; i < 600; i++) {
        vie.avancer(IMAGE, { ...CALME, ...perception });
        const { angle, regardX, regardY } = vie.pose();
        releves.push([angle, regardX, regardY]);
      }
      return Math.max(...[0, 1, 2].map((k) => Math.max(...releves.map((r) => r[k]!)) - Math.min(...releves.map((r) => r[k]!))));
    }

    test.each(TOUS_LES_NIVEAUX)('au repos, l’astre de niveau %i a la sienne, sans jamais sauter', (niveau) => {
      const vie = creer({ niveau });
      vivre(vie, 4);
      expect(agitation(vie)).toBeGreaterThan(0.1);
      let avant = vie.pose();
      for (let i = 0; i < 600; i++) {
        vie.avancer(IMAGE, CALME);
        const pose = vie.pose();
        for (const cle of ['angle', 'regardX', 'regardY'] as const) expect(Math.abs(pose[cle] - avant[cle])).toBeLessThan(0.12);
        avant = pose;
      }
    });

    test('elles s’effacent dès qu’il a quelque chose à regarder', () => {
      const vie = creer({ niveau: 3 });
      vivre(vie, 4, { regardX: 1 });
      expect(agitation(vie, { regardX: 1 })).toBeLessThan(0.02);
    });

    test('animations réduites : aucune', () => {
      mouvement.reduit = true;
      const vie = creer({ niveau: 3 });
      vivre(vie, 4);
      expect(agitation(vie)).toBeLessThan(0.02);
    });
  });

  test('endormi pour de bon en fin de partie, il ne se réveille plus', () => {
    const vie = creer();
    vie.endormir();
    vivre(vie, 1, { danger: 1 });
    expect(vie.pose().visage.rire).toBeLessThan(-0.8);
    expect(vie.pose().visage.goutte).toBeLessThan(0.05);
  });
});
