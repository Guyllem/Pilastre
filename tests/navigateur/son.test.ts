import type { Page } from 'playwright';
import { afterEach, expect, test } from 'vitest';
import { partieAvec, pileTropHaute } from '../unitaires/outils.ts';
import { ADRESSE, jouerOuReprendre, lirePartie, ouvrir, type Jeu } from './outils.ts';
import { QUATRE_ASTRES, situation } from './situations.ts';

let jeu: Jeu;
afterEach(async () => {
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

interface Sonde {
  contexte: AudioContext | null;
  /** Plus forte amplitude entendue depuis le dernier relevé. */
  crete: number;
  /** Nombre de sons lancés depuis l'ouverture. */
  lances: number;
}

/** Écoute ce qui part vers les haut-parleurs, sans rien changer au jeu. */
function poserUneSonde(): void {
  const sonde: Sonde = { contexte: null, crete: 0, lances: 0 };
  Object.assign(window, { sonde });
  for (const { prototype } of [OscillatorNode, AudioBufferSourceNode]) {
    const demarrer = prototype.start as (...args: unknown[]) => void;
    prototype.start = function (this: AudioScheduledSourceNode, ...args: unknown[]) {
      sonde.lances++;
      demarrer.apply(this, args);
    };
  }
  const brancher = AudioNode.prototype.connect as (this: AudioNode, ...cible: unknown[]) => AudioNode;
  AudioNode.prototype.connect = function (this: AudioNode, ...cible: unknown[]) {
    if (cible[0] instanceof AudioDestinationNode && !sonde.contexte) {
      sonde.contexte = this.context as AudioContext;
      const analyse = this.context.createAnalyser();
      const releve = new Float32Array(analyse.fftSize);
      brancher.call(this, analyse);
      /* Un contexte arrêté rend sans fin son dernier relevé, alors que plus rien ne sort. */
      setInterval(() => {
        if (sonde.contexte?.state !== 'running') return;
        analyse.getFloatTimeDomainData(releve);
        for (const v of releve) sonde.crete = Math.max(sonde.crete, Math.abs(v));
      }, 20);
    }
    return brancher.apply(this, cible);
  } as typeof AudioNode.prototype.connect;
}

async function ouvrirAvecSonde(reglages: object, partie?: object): Promise<Page> {
  jeu = await ouvrir({
    donnees: { 'pilastre.regles-vues': true, 'pilastre.reglages': reglages, ...(partie && { 'pilastre.partie': partie }) },
  });
  await jeu.contexte.addInitScript(poserUneSonde);
  await jeu.page.reload();
  return jeu.page;
}

const etat = (page: Page) => page.evaluate(() => (window as unknown as { sonde: Sonde }).sonde.contexte?.state ?? 'absent');

const lances = (page: Page) => page.evaluate(() => (window as unknown as { sonde: Sonde }).sonde.lances);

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

test('régler les effets au clavier ne fait entendre qu’un aperçu, quel que soit le trajet', async () => {
  const page = await ouvrirAvecSonde({ musique: 0, effets: 0.3, animationsReduites: null });
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByLabel('Effets').focus();
  await page.waitForTimeout(600);
  const sonsPour = async (crans: number) => {
    const avant = await lances(page);
    for (let i = 0; i < crans; i++) {
      await page.keyboard.down('ArrowRight');
      await page.waitForTimeout(35);
    }
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(900);
    return (await lances(page)) - avant;
  };
  const unCran = await sonsPour(1);
  expect(unCran).toBeGreaterThan(0);
  expect(await sonsPour(12)).toBe(unCran);
});

test('au doigt aussi, le premier appui réveille le son', async () => {
  const donnees = { 'pilastre.regles-vues': true, 'pilastre.reglages': { musique: 1, effets: 1, animationsReduites: null } };
  jeu = await ouvrir({ donnees, tactile: true });
  const { x, y, width, height } = (await jeu.page.locator('.menu .principal').boundingBox())!;
  await jeu.contexte.addInitScript(poserUneSonde);
  /* Interroger la page compterait comme un geste du joueur : on touche l'écran sans rien lui demander avant. */
  const neuve = await jeu.contexte.newPage();
  await neuve.goto(ADRESSE);
  await neuve.waitForTimeout(700);
  await neuve.touchscreen.tap(x + width / 2, y + height / 2);
  await neuve.waitForTimeout(700);
  expect(await etat(neuve)).toBe('running');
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

test('une pause en pleine onde fige aussi le son ; à la reprise, l’image et le bruit finissent ensemble', async () => {
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  await page.waitForTimeout(900);
  await page.keyboard.press('3');
  await page.waitForTimeout(350);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  expect((await lirePartie(page))!.onde).toBeGreaterThan(0.8);
  await page.waitForTimeout(150);
  expect(await ecouter(page, 1500)).toBeLessThan(0.0005);
  await page.keyboard.press('Escape');
  expect(await ecouter(page, 900)).toBeGreaterThan(0.01);
});

test('le pouls du danger s’éteint pendant la pause', async () => {
  const partie = partieAvec(pileTropHaute()).exporter();
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, partie);
  await jouerOuReprendre(page);
  await page.waitForTimeout(1300);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  expect(Math.max(...(await lirePartie(page))!.astres.map(({ dehors }) => dehors))).toBeGreaterThan(0.8);
  expect(await ecouter(page, 1200)).toBeGreaterThan(0.002);
  await page.waitForTimeout(5000);
  expect(await ecouter(page, 1500)).toBeLessThan(0.0005);
});
