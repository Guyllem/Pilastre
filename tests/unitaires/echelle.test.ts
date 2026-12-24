import { afterEach, expect, test, vi } from 'vitest';
import { mesurer } from '../../src/rendu/astres/echelle.ts';
import { densite } from '../../src/rendu/densite.ts';
import { FauxContexte } from './toile.ts';

afterEach(() => vi.unstubAllGlobals());

test('à toute échelle d’affichage, un astre garde le style que lui donne sa taille dans la page', () => {
  for (const devicePixelRatio of [1, 1.25, 2, 2.5, 3]) {
    vi.stubGlobal('window', { devicePixelRatio });
    const { ctx } = new FauxContexte();
    ctx.scale(densite(), densite());
    const { page, ecran } = mesurer(ctx, 20);
    expect(page, `densité ${devicePixelRatio}`).toBeCloseTo(20, 6);
    expect(ecran).toBeCloseTo(20 * Math.min(2, devicePixelRatio), 6);
  }
});
