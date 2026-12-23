import { afterEach, expect, test } from 'vitest';
import { jouerOuReprendre, lirePartie, ouvrir, type Jeu } from './outils.ts';

let jeu: Jeu;
afterEach(() => jeu.fermer());

test('le fichier s’ouvre par double-clic : hors ligne, polices comprises, sans erreur', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await jeu.contexte.setOffline(true);
  await page.reload();
  await page.waitForSelector('.menu .principal');
  expect(await page.title()).toBe('Pilastre');
  expect(await page.evaluate(() => [...document.fonts].map((f) => [f.family.replaceAll('"', ''), f.status]))).toEqual([
    ['Galindo', 'loaded'],
    ['Kiwi Maru', 'loaded'],
  ]);
  await jouerOuReprendre(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  expect(jeu.requetes.filter((url) => !/^(file|data|blob):/.test(url))).toEqual([]);
  expect(jeu.plaintes).toEqual([]);
});

test('les règles s’affichent à la première partie seulement, et restent consultables', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await page.getByRole('button', { name: 'Jouer' }).click();
  await expect.poll(() => page.getByRole('dialog', { name: 'Comment jouer' }).isVisible()).toBe(true);
  await page.getByRole('button', { name: 'C’est parti' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Accueil' }).click();
  await page.getByRole('button', { name: 'Jouer' }).or(page.getByRole('button', { name: /Reprendre/ })).first().click();
  await page.waitForTimeout(300);
  expect(await page.getByRole('dialog').count()).toBe(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Règles' }).click();
  expect(await page.getByRole('dialog', { name: 'Comment jouer' }).isVisible()).toBe(true);
  expect(jeu.plaintes).toEqual([]);
});

test('tout se joue au clavier seul, de l’accueil à la pause', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Enter');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');
  await page.waitForTimeout(900);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1300);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.press('Space');
  await page.waitForTimeout(1300);
  const partie = await lirePartie(page);
  expect(partie!.bilan.lachers).toBe(2);
  const abscisses = partie!.astres.map((a) => a.x).sort((a, b) => a - b);
  expect(abscisses[0]).toBeLessThan(3);
  expect(abscisses.at(-1)).toBeGreaterThan(6);

  await page.keyboard.press('Escape');
  expect(await page.getByRole('dialog', { name: 'Pause' }).isVisible()).toBe(true);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  expect(await page.getByRole('dialog', { name: 'Comment jouer' }).isVisible()).toBe(true);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(() => page.getByRole('dialog').count()).toBe(0);
  await page.keyboard.press('Space');
  await page.waitForTimeout(600);
  expect((await lirePartie(page))!.bilan.lachers).toBe(3);
  expect(jeu.plaintes).toEqual([]);
});

test('sans stockage autorisé, le jeu prévient et garde la partie tant que la fenêtre est ouverte', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await jeu.contexte.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('refusé', 'QuotaExceededError');
    };
  });
  await page.reload();
  expect(await page.locator('.accueil-alerte').innerText()).toContain('refuse d’enregistrer');
  await jouerOuReprendre(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Accueil' }).click();
  expect(await page.locator('.menu .principal').innerText()).toMatch(/Reprendre la partie/);
  expect(jeu.plaintes).toEqual([]);
});
