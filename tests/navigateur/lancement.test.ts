import { readFileSync } from 'node:fs';
import type { Page } from 'playwright';
import { afterEach, expect, test } from 'vitest';
import { inscrire } from '../../src/jeu/palmares.ts';
import { PALMARES_VIDE } from '../unitaires/outils.ts';
import { jouerOuReprendre, lirePartie, lireStockage, noterLesAnnonces, ouvrir, type Jeu } from './outils.ts';
import { QUATRE_ASTRES, situation } from './situations.ts';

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

test('le fichier livré porte la licence du jeu et celles de ce qu’il embarque', async () => {
  jeu = await ouvrir();
  const livre = readFileSync('Pilastre.html', 'utf8');
  for (const licence of ['LICENSE', 'node_modules/planck/LICENSE.txt', 'src/ui/polices/LICENCE-galindo.txt', 'src/ui/polices/LICENCE-kiwi-maru.txt']) {
    expect(livre.includes(readFileSync(licence, 'utf8').trim()), licence).toBe(true);
  }
});

test('les règles s’affichent à la première partie seulement, et restent consultables', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await page.getByRole('button', { name: 'Jouer' }).click();
  await expect.poll(() => page.getByRole('dialog', { name: 'Comment jouer' }).isVisible()).toBe(true);
  await page.getByRole('button', { name: 'C’est parti' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Recommencer' }).click();
  await page.waitForTimeout(400);
  expect(await page.getByRole('dialog').count(), 'une seconde partie commence sans les règles').toBe(0);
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
  await page.waitForSelector('.accueil-alerte:not([hidden])');
  expect(await page.locator('.accueil-alerte').innerText()).toContain('refuse d’enregistrer');
  await jouerOuReprendre(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Accueil' }).click();
  expect(await page.locator('.menu .principal').innerText()).toMatch(/Reprendre la partie/);
  expect(jeu.plaintes).toEqual([]);
});

/** Ne laisse plus un caractère de libre dans le stockage, que toutes les pages ouvertes depuis le disque se partagent. */
const remplirLeStockage = (page: Page) =>
  page.evaluate(() => {
    for (let taille = 2 ** 22; taille >= 1; taille /= 2) {
      try {
        for (let i = 0; ; i++) localStorage.setItem(`autre-page.${taille}.${i}`, 'x'.repeat(taille));
      } catch {
        continue;
      }
    }
  });

test('si le stockage se remplit en pleine partie, le jeu prévient aussitôt, et la pause ne promet plus rien', async () => {
  jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 40 }) } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  await page.waitForTimeout(400);
  const annonces = await noterLesAnnonces(page);
  await remplirLeStockage(page);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(700);
  }
  await page.locator('.bandeau.visible').waitFor({ state: 'detached' });
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  expect((await annonces()).filter((texte) => texte.includes('n’enregistre plus')), 'une fois, pas à chaque sauvegarde').toHaveLength(1);
  await page.keyboard.press('Escape');
  const pause = await page.getByRole('dialog', { name: 'Pause' }).innerText();
  expect(pause).toContain('perdus à la fermeture');
  expect(pause).not.toContain('tu peux fermer');
  expect(jeu.plaintes).toEqual([]);
});

test('« Tout effacer » efface vraiment, même quand le navigateur n’accepte plus rien', async () => {
  const { palmares } = inscrire(PALMARES_VIDE, { ...situation(QUATRE_ASTRES).bilan, score: 777, date: 1_790_000_000_000 });
  jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 40 }), 'pilastre.palmares': palmares } });
  const { page } = jeu;
  await remplirLeStockage(page);
  await page.reload();
  await page.waitForSelector('.accueil-alerte:not([hidden])');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await page.getByRole('dialog', { name: 'Effacer toutes les données ?' }).getByRole('button', { name: 'Tout effacer' }).click();
  await page.reload();
  expect(await page.locator('.menu .principal').innerText()).toBe('Jouer');
  for (const cle of ['partie', 'palmares']) expect(await lireStockage(page, `pilastre.${cle}`), cle).toBeNull();
  expect(jeu.plaintes).toEqual([]);
});
