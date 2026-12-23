import { describe, expect, test } from 'vitest';
import { PAS } from '../../src/jeu/constantes.ts';
import { Monde } from '../../src/jeu/monde.ts';

const astre = (id: number, x: number, y: number) =>
  ({ id, niveau: 5, x, y, angle: 0, vx: 0, vy: 0, va: 0, age: 0, grace: 0, dehors: 0, chaine: 0, dort: false }) as const;

describe('monde physique', () => {
  test('la boîte peut avoir d’autres dimensions que celle du jeu', () => {
    const monde = new Monde(20, 5);
    const a = monde.ajouter({ ...astre(1, 17, 0), vx: 1.5 });
    for (let i = 0; i < 3 / PAS; i++) monde.avancer(PAS);
    expect(a.x).toBeGreaterThan(17);
    expect(a.x).toBeLessThanOrEqual(20 - a.rayon + 0.05);
    expect(a.y).toBeCloseTo(5 - a.rayon, 1);
  });

  test('un choc est signalé une fois, avec une force qui dépend de la vitesse', () => {
    const forces = [0, 9].map((y) => {
      const monde = new Monde();
      monde.ajouter(astre(1, 5, y));
      const chocs = [];
      for (let i = 0; i < 2 / PAS; i++) chocs.push(...monde.avancer(PAS));
      return chocs[0]!.force;
    });
    expect(forces[0]).toBeGreaterThan(forces[1]!);
    expect(forces[0]).toBeLessThanOrEqual(1);
  });

  test('l’affichage interpole entre deux pas sans jamais faire de tour complet', () => {
    const monde = new Monde();
    const a = monde.ajouter(astre(1, 5, 5));
    a.angleAvant = 3.1;
    a.corps.setAngle(-3.1);
    a.xAvant = 4;
    expect(a.apparence(0.5).x).toBeCloseTo(4.5);
    expect(Math.abs(a.apparence(0.5).angle)).toBeGreaterThan(3);
  });
});
