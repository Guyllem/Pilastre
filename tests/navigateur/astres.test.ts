import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import type { DessinAstres, Expression } from '../../src/rendu/astres/contrat.ts';

let serveur: ViteDevServer;
let navigateur: Browser;

beforeAll(async () => {
  serveur = await createServer({
    configFile: false,
    logLevel: 'error',
    cacheDir: 'node_modules/.vite-astres',
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  });
  await serveur.listen();
  navigateur = await chromium.launch({ channel: 'chrome' });
});
afterAll(async () => {
  await navigateur.close();
  await serveur.close();
});

/** Dessine tous les astres dans tous les états et rend ce qui a échoué ou laissé une trace. */
function toutDessiner(): { erreurs: string[]; vides: string[]; essais: number } {
  const { dessin } = window as unknown as { dessin: DessinAstres };
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.canvas.width = ctx.canvas.height = 120;
  const expressions: Expression[] = ['calme', 'joie', 'surprise', 'choc', 'curiosite', 'inquietude', 'panique', 'sommeil'];
  const erreurs = new Set<string>();
  const vides = new Set<string>();
  let essais = 0;
  for (let niveau = 1 as Parameters<DessinAstres['visagePour']>[0]; niveau <= 11; niveau++) {
    for (const expression of expressions) {
      for (const rayon of [0.05, 0.5, 1, 2, 3, 5, 9, 16, 30, 90, 260]) {
        for (const registre of [0, 0.4, 1]) {
          const pose = { angle: rayon, regardX: 0.7, regardY: -0.5, visage: dessin.visagePour(niveau, expression), temps: 2.3, registre };
          ctx.reset();
          ctx.globalAlpha = 0.5;
          essais++;
          try {
            dessin.dessinerArriere(ctx, niveau, 60, 60, rayon, pose);
            dessin.dessinerCorps(ctx, niveau, 60, 60, rayon, pose);
          } catch (erreur) {
            erreurs.add(`niveau ${niveau}, rayon ${rayon} : ${(erreur as Error).message}`);
          }
          if (ctx.globalAlpha !== 0.5 || !ctx.getTransform().isIdentity) erreurs.add(`niveau ${niveau} : contexte non rendu`);
          if (rayon >= 3 && ctx.getImageData(60, 60, 1, 1).data[3] === 0) vides.add(`niveau ${niveau}, rayon ${rayon}`);
        }
      }
    }
  }
  return { erreurs: [...erreurs], vides: [...vides], essais };
}

test('chaque astre se dessine à toute taille et dans toute expression, sans erreur ni trace dans le contexte', async () => {
  const page = await navigateur.newPage();
  const body = '<!doctype html><script type="module">import { dessin } from "/src/rendu/astres/index.ts"; window.dessin = dessin;</script>';
  await page.route('**/planche-vide', (route) => route.fulfill({ contentType: 'text/html', body }));
  await page.goto(`${serveur.resolvedUrls!.local[0]}planche-vide`);
  await page.waitForFunction(() => 'dessin' in window);
  const { erreurs, vides, essais } = await page.evaluate(toutDessiner);
  expect(erreurs).toEqual([]);
  expect(vides).toEqual([]);
  expect(essais).toBe(11 * 8 * 11 * 3);
});
