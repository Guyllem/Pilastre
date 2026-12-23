import { describe, expect, test } from 'vitest';
import { PAS } from '../../src/jeu/constantes.ts';
import { Monde } from '../../src/jeu/monde.ts';
import { ASTRE_NEUF } from '../../src/jeu/sauvegarde.ts';

const astre = (id: number, x: number, y: number) => ({ ...ASTRE_NEUF, id, niveau: 5, x, y }) as const;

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
    const chocsDepuis = (y: number) => {
      const monde = new Monde();
      monde.ajouter(astre(1, 5, y));
      return Array.from({ length: 2 / PAS }, () => monde.avancer(PAS)).flat();
    };
    const petite = chocsDepuis(9);
    const grande = chocsDepuis(0);
    expect(petite).toHaveLength(1);
    expect(grande[0]!.force).toBeGreaterThan(petite[0]!.force);
    expect(grande[0]!.force).toBeLessThanOrEqual(1);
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
