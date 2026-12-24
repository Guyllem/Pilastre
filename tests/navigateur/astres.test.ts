import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, expect, inject, test } from 'vitest';
import { createServer, type ViteDevServer } from 'vite';
import type * as Banc from './banc-astres.ts';
import { LANCEMENT } from './outils.ts';

declare const banc: typeof Banc;

const [TERRE, URANUS, SATURNE, SOLEIL] = [6, 8, 9, 11] as const;

/** Saut toléré quand des yeux se ferment. Dessinés sans carte graphique, les traits fins sautent un peu plus. */
const SAUT_MAX = inject('sansCarteGraphique') ? 10 : 4;

let serveur: ViteDevServer;
let navigateur: Browser;
let page: Page;

beforeAll(async () => {
  serveur = await createServer({
    configFile: false,
    logLevel: 'error',
    cacheDir: 'node_modules/.vite-astres',
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
  });
  await serveur.listen();
  navigateur = await chromium.launch(LANCEMENT);
  page = await navigateur.newPage();
  const body = '<!doctype html><script type="module">import * as banc from "/tests/navigateur/banc-astres.ts"; window.banc = banc;</script>';
  await page.route('**/planche-vide', (route) => route.fulfill({ contentType: 'text/html', body }));
  await page.goto(`${serveur.resolvedUrls!.local[0]}planche-vide`);
  await page.waitForFunction(() => 'banc' in window);
});
afterAll(async () => {
  await navigateur.close();
  await serveur.close();
});

test('chaque astre se dessine à toute taille et dans toute expression, sans erreur ni trace dans le contexte', async () => {
  const { erreurs, vides, essais } = await page.evaluate(() => banc.toutDessiner());
  expect(erreurs).toEqual([]);
  expect(vides).toEqual([]);
  expect(essais).toBe(11 * 8 * 11 * 3);
});

test('chaque astre a huit visages bien distincts', async () => {
  for (const ecart of await page.evaluate(() => banc.ecartsEntreExpressions())) expect(ecart).toBeGreaterThan(10);
});

/** Le Soleil se reconnaît à sa couronne, et le petit Uranus à son cerceau : leur surface peut rester unie. */
test('chaque surface porte ses détails, même en petit', async () => {
  for (const rayon of [12, 25, 70]) {
    const parts = await page.evaluate((r) => banc.partsDeDetails(r), rayon);
    parts.forEach((part, i) => {
      const unie = i + 1 === SOLEIL || (i + 1 === URANUS && rayon < 17);
      if (!unie) expect(part, `niveau ${i + 1}, rayon ${rayon}`).toBeGreaterThan(0.05);
    });
  }
});

test('seuls les anneaux et les flammes débordent du disque', async () => {
  const debords = await page.evaluate(() => banc.debords());
  debords.forEach((debord, i) => {
    if ([URANUS, SATURNE, SOLEIL].includes(i + 1 as never)) expect(debord, `niveau ${i + 1}`).toBeGreaterThan(0.1);
    else expect(debord, `niveau ${i + 1}`).toBe(0);
  });
});

test('des yeux qui se ferment peu à peu ne sautent jamais d’une forme à l’autre', async () => {
  for (const { niveau, ouverture, saut } of await page.evaluate(() => banc.sautsDePaupieres())) {
    expect(saut, `niveau ${niveau}, ouverture ${ouverture.toFixed(2)}`).toBeLessThan(SAUT_MAX);
  }
});

test('la naissance de la Terre s’achève sans qu’un liseré surgisse d’un coup', async () => {
  const compter = (registre: number) => page.evaluate(([niveau, r]) => banc.pixelsDEncre(niveau, 'jaune', r), [TERRE, registre] as const);
  const calee = await compter(0);
  expect(calee).toBeGreaterThan(20);
  expect(await compter(0.002)).toBeGreaterThan(calee * 0.6);
});

test('pendant une naissance, l’avant de l’anneau reste devant le corps', async () => {
  for (const [niveau, inclinaison] of [[URANUS, 1.3 - Math.PI], [SATURNE, -0.24]] as const) {
    for (const registre of [0, 0.15, 0.3, 0.6, 1]) {
      const part = await page.evaluate(([n, i, r]) => banc.avantRecouvert(n, i, r), [niveau, inclinaison, registre] as const);
      expect(part, `niveau ${niveau}, registre ${registre}`).toBeLessThan(0.01);
    }
  }
});
