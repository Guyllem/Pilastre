import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { SceneAccueil } from '../../src/rendu/scene-accueil.ts';
import { FauxContexte, dessinNote, installerDesToiles } from './toile.ts';

beforeEach(() => void installerDesToiles());
afterEach(() => vi.unstubAllGlobals());

const IMAGE = 1 / 60;
const CASE = { x: 600, y: 30, largeur: 560, hauteur: 600 };

function pile() {
  const { dessin, corps } = dessinNote();
  const scene = new SceneAccueil(dessin);
  scene.placer(CASE);
  const image = () => {
    scene.avancer(IMAGE);
    corps.length = 0;
    scene.dessiner(new FauxContexte().ctx);
    return corps;
  };
  return { scene, image };
}

describe('la pile de l’accueil', () => {
  test('reformée d’un coup, elle montre onze visages déjà droits', () => {
    const { image } = pile();
    const astres = image();
    expect(astres).toHaveLength(11);
    for (const { pose, niveau } of astres) expect(Math.cos(pose.angle), `niveau ${niveau}`).toBeGreaterThan(Math.cos(0.3));
  });

  test('elle s’assoupit quand on la laisse, et se réveille dès que le pointeur bouge', () => {
    const { scene, image } = pile();
    for (let t = 0; t < 60; t += IMAGE) image();
    expect(image().every(({ pose }) => pose.visage.rire < -0.8)).toBe(true);
    for (let i = 0; i < 60; i++) {
      scene.suivre({ x: 700 + i, y: 300 }, true);
      image();
    }
    expect(image().every(({ pose }) => pose.visage.rire > -0.1)).toBe(true);
  });

  test('elle se reforme même si la fenêtre se redimensionne très lentement', () => {
    const { scene, image } = pile();
    for (let largeur = CASE.largeur; largeur > 300; largeur -= 0.5) scene.placer({ ...CASE, largeur });
    for (const { x, rayon } of image()) {
      expect(x - rayon).toBeGreaterThan(CASE.x - 2);
      expect(x + rayon).toBeLessThan(CASE.x + 302);
    }
  });
});
