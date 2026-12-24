import { afterEach, expect, test } from 'vitest';
import { inscrire } from '../../src/jeu/palmares.ts';
import { PALMARES_VIDE } from '../unitaires/outils.ts';
import { jouerOuReprendre, lirePartie, lireStockage, ouvrir, type Jeu } from './outils.ts';
import { QUATRE_ASTRES, situation } from './situations.ts';

let jeu: Jeu;
afterEach(async () => {
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

const palmares = inscrire(PALMARES_VIDE, {
  score: 512, date: 1_790_000_000_000, plusGrand: 8, fusions: 40, lachers: 70, supernovas: 0, objetsUtilises: 2, duree: 300,
}).palmares;

test('volumes et animations réduites sont retenus d’une ouverture à l’autre', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByLabel('Musique').fill('20');
  await page.getByLabel('Effets').fill('0');
  await page.getByLabel('Réduire les animations').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).last().click();
  await page.reload();
  await page.getByRole('button', { name: 'Réglages' }).click();
  expect(await page.getByLabel('Musique').inputValue()).toBe('20');
  expect(await page.getByLabel('Effets').inputValue()).toBe('0');
  expect(await page.getByLabel('Réduire les animations').isChecked()).toBe(true);
  expect(await page.locator('.reglage output').allTextContents()).toEqual(['20\u00a0%', 'Muet']);
  expect(await lireStockage(page, 'pilastre.reglages')).toEqual({ musique: 0.2, effets: 0, animationsReduites: true });
});

test('la préférence du système réduit les animations tant que le joueur n’a rien choisi', async () => {
  jeu = await ouvrir();
  const { page } = jeu;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await page.getByRole('button', { name: 'Réglages' }).click();
  expect(await page.getByLabel('Réduire les animations').isChecked()).toBe(true);
  await page.getByLabel('Réduire les animations').uncheck();
  await page.reload();
  await page.getByRole('button', { name: 'Réglages' }).click();
  expect(await page.getByLabel('Réduire les animations').isChecked()).toBe(false);
});

test('effacer les données demande confirmation, puis remet tout à zéro', async () => {
  jeu = await ouvrir({
    donnees: { 'pilastre.regles-vues': true, 'pilastre.palmares': palmares, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 60 }) },
  });
  const { page } = jeu;
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  const confirmation = page.getByRole('dialog', { name: 'Effacer toutes les données ?' });
  await confirmation.getByRole('button', { name: 'Garder mes données' }).click();
  expect((await lirePartie(page))!.score).toBe(60);

  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await confirmation.getByRole('button', { name: 'Tout effacer' }).click();
  await expect.poll(() => page.getByRole('dialog').count()).toBe(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((c) => c.startsWith('pilastre.')))).toEqual([]);
  expect(await page.locator('.menu .principal').innerText()).toBe('Jouer');
  await page.getByRole('button', { name: 'Scores' }).click();
  expect(await page.locator('.scores-vide').innerText()).toContain('Aucune partie terminée');
});

test('une touche Entrée de trop n’efface rien : le focus attend sur « Garder mes données »', async () => {
  jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 60 }) } });
  const { page } = jeu;
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Tout effacer' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Effacer toutes les données ?' }).waitFor();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Effacer toutes les données ?' }).waitFor({ state: 'detached' });
  expect((await lirePartie(page))!.score).toBe(60);
});

test('effacer depuis la pause ramène à un accueil neuf et jouable', async () => {
  jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES) } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await page.getByRole('dialog', { name: 'Effacer toutes les données ?' }).getByRole('button', { name: 'Tout effacer' }).click();
  await page.waitForTimeout(1500);
  expect(await lirePartie(page)).toBeNull();
  await jouerOuReprendre(page);
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  expect((await lirePartie(page))!.bilan.lachers).toBe(1);
});

test('scores : tableau daté, statistiques, retour à l’accueil au clavier', async () => {
  jeu = await ouvrir({ donnees: { 'pilastre.palmares': palmares } });
  const { page } = jeu;
  await page.getByRole('button', { name: 'Scores' }).click();
  const ecran = page.locator('.scores');
  expect(await ecran.locator('tbody tr').count()).toBe(1);
  expect(await ecran.innerText()).toMatch(/512[\s\S]*2026[\s\S]*Parties jouées[\s\S]*Temps de jeu\s*5\s*min/);
  await page.keyboard.press('Escape');
  expect(await page.locator('.accueil').isVisible()).toBe(true);
});
