/**
 * Rend les sons du jeu dans Chrome et les mesure, faute de pouvoir les écouter.
 *
 *   node outils/ecoute.mjs <dossier de sortie> [--sons fusion-02,musique] [--graine 1] [--images]
 *   node outils/ecoute.mjs --direct
 *
 * Hors ligne : écrit un WAV par scène (et son spectrogramme avec --images), puis affiche ses mesures.
 * En direct : réveille le vrai moteur d'un clic, laisse jouer 40 s de musique, lance deux cents effets,
 * suspend et reprend, puis vérifie que les nœuds audio disparaissent et que la console reste muette.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    sons: { type: 'string' },
    graine: { type: 'string', default: '1' },
    images: { type: 'boolean', default: false },
    direct: { type: 'boolean', default: false },
  },
});
const [sortie] = positionals;
if (!sortie && !values.direct) {
  console.error('Usage : node outils/ecoute.mjs <dossier de sortie> [--sons a,b] [--graine 1] [--images] | --direct');
  process.exit(1);
}

const racine = resolve(import.meta.dirname, '..');
const cache = resolve(racine, `node_modules/.vite-ecoute-${process.pid}`);
const serveur = await createServer({
  root: racine,
  configFile: false,
  logLevel: 'error',
  cacheDir: cache,
  server: { port: 20000 + (process.pid % 30000), hmr: false, watch: null },
});
await serveur.listen();
const navigateur = await chromium.launch({ channel: 'chrome' });
let echec = false;

/** Ouvre la page d'écoute ; toute erreur et tout avertissement y font échouer la vérification. */
async function ouvrirPage(avantDeCharger = async () => {}) {
  const page = await navigateur.newPage({ viewport: { width: 1500, height: 900 } });
  page.on('pageerror', (erreur) => {
    echec = true;
    console.error(erreur.message);
  });
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return;
    echec = true;
    console.error(`[${message.type()}] ${message.text()}`);
  });
  await avantDeCharger(page);
  await page.goto(`${serveur.resolvedUrls.local[0]}outils/ecoute/index.html`);
  await page.waitForSelector('html[data-pret]', { state: 'attached', timeout: 25000 });
  return page;
}

const COLONNES = [
  ['crête', (m) => m.creteDb.toFixed(1)],
  ['RMS', (m) => m.rmsDb.toFixed(1)],
  ['sonie max', (m) => m.sonieMax.toFixed(1)],
  ['centroïde', (m) => m.centroideHz.toFixed(0)],
  ['> 5 kHz', (m) => `${(100 * m.partAigue).toFixed(2)} %`],
  ['< 80 Hz', (m) => `${(100 * m.partGrave).toFixed(1)} %`],
  ['durée', (m) => m.duree.toFixed(2)],
  ['dernier', (m) => m.dernierEchantillon.toExponential(1)],
  ['saut', (m) => m.saut.toFixed(3)],
];

async function rendreHorsLigne() {
  mkdirSync(sortie, { recursive: true });
  const pages = await Promise.all(Array.from({ length: 6 }, () => ouvrirPage()));
  const sons = values.sons?.split(',') ?? (await pages[0].evaluate(() => window.ecoute.scenes));
  const lignes = new Map();
  const file = [...sons];
  await Promise.all(
    pages.map(async (page) => {
      while (file.length > 0) {
        const son = file.shift();
        const { mesures, wav, image } = await page.evaluate(
          ([nom, graine, images]) => window.ecoute.rendre(nom, graine, images),
          [son, Number(values.graine), values.images],
        );
        writeFileSync(resolve(sortie, `${son}.wav`), Buffer.from(wav, 'base64'));
        if (values.images) writeFileSync(resolve(sortie, `${son}.png`), Buffer.from(image, 'base64'));
        lignes.set(son, [son.padEnd(17), ...COLONNES.map(([, lire]) => lire(mesures).padStart(10))].join(''));
      }
    }),
  );
  console.log(['son'.padEnd(17), ...COLONNES.map(([titre]) => titre.padStart(10))].join(''));
  for (const son of sons) console.log(lignes.get(son));
}

async function verifierEnDirect() {
  const noeuds = new Set();
  let cdp = null;
  let contexte = null;
  let etat = null;
  const page = await ouvrirPage(async (nouvelle) => {
    cdp = await nouvelle.context().newCDPSession(nouvelle);
    cdp.on('WebAudio.contextCreated', (evenement) => (contexte = evenement.context.contextId));
    cdp.on('WebAudio.contextChanged', (evenement) => (etat = evenement.context.contextState));
    cdp.on('WebAudio.audioNodeCreated', ({ node }) => noeuds.add(node.nodeId));
    cdp.on('WebAudio.audioNodeWillBeDestroyed', ({ nodeId }) => noeuds.delete(nodeId));
    await cdp.send('WebAudio.enable');
    await cdp.send('HeapProfiler.enable');
  });

  async function relever(titre) {
    await cdp.send('HeapProfiler.collectGarbage');
    const { realtimeData } = await cdp.send('WebAudio.getRealtimeData', { contextId: contexte });
    const charge = (100 * realtimeData.renderCapacity).toFixed(1);
    console.log(`${titre.padEnd(28)} ${String(noeuds.size).padStart(5)} nœuds, charge ${charge.padStart(5)} %`);
    return noeuds.size;
  }

  /** Attend que le contexte change d'état ; la carte son met parfois plus d'une seconde à se rouvrir. */
  async function attendreEtat(voulu) {
    const debut = Date.now();
    while (etat !== voulu) {
      if (Date.now() - debut > 5000) throw new Error(`Le contexte devait passer à « ${voulu} », il est « ${etat} ».`);
      await page.waitForTimeout(20);
    }
    console.log(`contexte « ${voulu} » en ${Date.now() - debut} ms`);
  }

  await page.waitForTimeout(500);
  if (contexte !== null) throw new Error('Un contexte audio existe avant le premier geste.');
  await page.mouse.click(300, 300);
  await page.waitForTimeout(1000);
  await relever('après le clic');
  for (let i = 1; i <= 4; i++) {
    await page.waitForTimeout(i === 1 ? 9000 : 10000);
    await page.evaluate((valeur) => window.ecoute.moteur.tension(valeur), i === 2 ? 0.9 : 0);
    await relever(`musique, ${i * 10} s`);
  }
  await page.evaluate(() => window.ecoute.lancerRafale());
  const sommet = await relever('après deux cents effets');
  await page.evaluate(() => window.ecoute.moteur.suspendre());
  await attendreEtat('suspended');
  await page.evaluate(() => window.ecoute.moteur.reprendre());
  await attendreEtat('running');
  await page.evaluate(() => window.ecoute.moteur.reglerMusique(0));
  await page.waitForTimeout(9000);
  const repos = await relever('au repos, musique coupée');
  if (repos >= sommet / 2) throw new Error('Les nœuds audio ne redescendent pas.');
}

try {
  await (values.direct ? verifierEnDirect() : rendreHorsLigne());
} catch (erreur) {
  echec = true;
  console.error(erreur.message);
}
await navigateur.close();
await serveur.close();
rmSync(cache, { recursive: true, force: true });
if (values.direct && !echec) console.log('Aucune erreur, aucun avertissement.');
process.exit(echec ? 1 : 0);
