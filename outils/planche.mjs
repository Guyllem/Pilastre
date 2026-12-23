/**
 * Photographie le dessin des astres dans Chrome.
 *
 *   node outils/planche.mjs <module> <dossier de sortie> [--vues planche,pile] [--dpr 2]
 *
 * <module> : chemin depuis la racine du projet, par exemple src/rendu/astres/index.ts.
 */
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    vues: { type: 'string', default: 'planche,expressions,pile,naissance,rotation' },
    dpr: { type: 'string', default: '1' },
  },
});
const [module, sortie] = positionals;
if (!module || !sortie) {
  console.error('Usage : node outils/planche.mjs <module> <dossier de sortie> [--vues a,b] [--dpr 2]');
  process.exit(1);
}

mkdirSync(sortie, { recursive: true });
const racine = resolve(import.meta.dirname, '..');
const cache = resolve(racine, `node_modules/.vite-planche-${process.pid}`);
const serveur = await createServer({
  root: racine,
  configFile: false,
  logLevel: 'error',
  cacheDir: cache,
  server: { port: 20000 + (process.pid % 30000), hmr: false, watch: null },
});
await serveur.listen();
const base = serveur.resolvedUrls.local[0];
const navigateur = await chromium.launch({ channel: 'chrome' });
let echec = false;

await Promise.all(
  values.vues.split(',').map(async (vue) => {
    const page = await navigateur.newPage({
      viewport: { width: 1600, height: 1200 },
      deviceScaleFactor: Number(values.dpr),
    });
    const plantage = new Promise((_, refuser) => page.once('pageerror', refuser));
    plantage.catch(() => {});
    page.on('console', (message) => {
      if (message.type() === 'error') console.error(`[${vue}] ${message.text()}`);
    });
    await page.goto(`${base}outils/planche/index.html?module=/${module.replaceAll('\\', '/')}&vue=${vue}`);
    try {
      await Promise.race([page.waitForSelector('html[data-pret]', { state: 'attached', timeout: 25000 }), plantage]);
      await page.locator('#planche').screenshot({ path: resolve(sortie, `${vue}.png`) });
      console.log(`${vue}.png`);
    } catch (erreur) {
      echec = true;
      console.error(`[${vue}] ${erreur.message}`);
    }
  }),
);

await navigateur.close();
await serveur.close();
rmSync(cache, { recursive: true, force: true });
process.exit(echec ? 1 : 0);
