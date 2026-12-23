import type { Page } from 'playwright';
import { afterEach, expect, test } from 'vitest';
import { jouerOuReprendre, ouvrir, type Jeu } from './outils.ts';

let jeu: Jeu;
afterEach(async () => {
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

interface Sonde {
  contexte: AudioContext | null;
  /** Plus forte amplitude entendue depuis le dernier relevé. */
  crete: number;
}

/** Écoute ce qui part vers les haut-parleurs, sans rien changer au jeu. */
function poserUneSonde(): void {
  const sonde: Sonde = { contexte: null, crete: 0 };
  Object.assign(window, { sonde });
  const brancher = AudioNode.prototype.connect as (this: AudioNode, ...cible: unknown[]) => AudioNode;
  AudioNode.prototype.connect = function (this: AudioNode, ...cible: unknown[]) {
    if (cible[0] instanceof AudioDestinationNode && !sonde.contexte) {
      sonde.contexte = this.context as AudioContext;
      const analyse = this.context.createAnalyser();
      const releve = new Float32Array(analyse.fftSize);
      brancher.call(this, analyse);
      setInterval(() => {
        analyse.getFloatTimeDomainData(releve);
        for (const v of releve) sonde.crete = Math.max(sonde.crete, Math.abs(v));
      }, 20);
    }
    return brancher.apply(this, cible);
  } as typeof AudioNode.prototype.connect;
}

async function ouvrirAvecSonde(reglages: object): Promise<Page> {
  jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.reglages': reglages } });
  await jeu.contexte.addInitScript(poserUneSonde);
  await jeu.page.reload();
  return jeu.page;
}

const etat = (page: Page) => page.evaluate(() => (window as unknown as { sonde: Sonde }).sonde.contexte?.state ?? 'absent');

/** Amplitude maximale entendue pendant une durée. */
async function ecouter(page: Page, duree: number): Promise<number> {
  await page.evaluate(() => void ((window as unknown as { sonde: Sonde }).sonde.crete = 0));
  await page.waitForTimeout(duree);
  return page.evaluate(() => (window as unknown as { sonde: Sonde }).sonde.crete);
}

test('rien avant le premier geste, puis la musique et les effets s’entendent', async () => {
  const page = await ouvrirAvecSonde({ musique: 0.6, effets: 0.8, animationsReduites: null });
  await page.waitForTimeout(600);
  expect(await etat(page)).toBe('absent');

  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  const musique = await ecouter(page, 2500);
  expect(musique).toBeGreaterThan(0.002);

  await page.keyboard.press('3');
  await page.keyboard.press('Space');
  expect(await ecouter(page, 1500)).toBeGreaterThan(musique);
});

test('les deux curseurs à zéro : silence complet', async () => {
  const page = await ouvrirAvecSonde({ musique: 0, effets: 0, animationsReduites: null });
  await jouerOuReprendre(page);
  await page.keyboard.press('Space');
  expect(await ecouter(page, 2000)).toBe(0);
});

test('la fenêtre cachée se tait, puis le son revient avec elle', async () => {
  const page = await ouvrirAvecSonde({ musique: 1, effets: 0.8, animationsReduites: null });
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  const cacher = (cachee: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, cachee);
  await cacher(true);
  await expect.poll(() => etat(page)).toBe('suspended');
  await cacher(false);
  await expect.poll(() => etat(page)).toBe('running');
  expect(await ecouter(page, 2500)).toBeGreaterThan(0.002);
});
