import type { Page } from 'playwright';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { HAUTEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import type { SauvegardePartie } from '../../src/jeu/sauvegarde.ts';
import { ADRESSE, attendrePartie, auRepos, bonneAbscisse, cadre, creerProfil, effacerProfil, fairePasser, jouerOuReprendre, lacherEn, lirePalmares, lirePartie, ouvrir, surveiller, type Jeu } from './outils.ts';
import { QUATRE_ASTRES, situation } from './situations.ts';

let profil: string;
let jeu: Jeu;
beforeEach(() => {
  profil = creerProfil();
});
afterEach(async () => {
  await jeu.fermer().catch(() => undefined);
  effacerProfil(profil);
});

/** Partie telle qu'elle est à cet instant : le jeu l'enregistre comme si la fenêtre se fermait. */
async function etatExact(page: Page): Promise<SauvegardePartie> {
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  return (await lirePartie(page))!;
}

test('fermer le navigateur en pleine partie, le rouvrir : on retrouve tout', async () => {
  jeu = await ouvrir({ profil, manuelle: true, donnees: { 'pilastre.regles-vues': true } });
  const premiere = jeu.page;
  await jouerOuReprendre(premiere);
  const repere = await cadre(premiere);
  for (let i = 0; i < 9; i++) {
    await fairePasser(premiere, 1.5);
    await lacherEn(premiere, repere, i % 3 === 0 ? 1 + ((i * 2.7) % 8) : bonneAbscisse(await etatExact(premiere)));
  }
  await fairePasser(premiere, 1.5);
  await premiere.keyboard.press('3');
  let avant = await etatExact(premiere);
  expect(avant.onde).toBeGreaterThan(0);
  for (let secondes = 0; secondes < 30 && !auRepos(avant); secondes++) {
    await fairePasser(premiere, 1);
    avant = await etatExact(premiere);
  }
  expect(avant.bilan.lachers).toBe(9);
  expect(avant.astres.length).toBeGreaterThan(2);
  expect(avant.objets.onde).toBe(0);
  await jeu.fermer();

  jeu = await ouvrir({ profil });
  const { page } = jeu;
  expect(await page.locator('.menu .principal').innerText()).toMatch(/Reprendre la partie/);
  await jouerOuReprendre(page);
  await page.waitForTimeout(1300);
  const apres = (await lirePartie(page))!;

  expect(apres.score).toBe(avant.score);
  expect(apres.objets).toEqual(avant.objets);
  expect([apres.courant ?? apres.suivant, apres.palier]).toEqual([avant.courant ?? avant.suivant, avant.palier]);
  expect(apres.astres.map((a) => [a.id, a.niveau])).toEqual(avant.astres.map((a) => [a.id, a.niveau]));
  for (const astre of apres.astres) {
    const depart = avant.astres.find((a) => a.id === astre.id)!;
    expect(Math.hypot(astre.x - depart.x, astre.y - depart.y)).toBeLessThan(0.08);
  }
  expect(jeu.plaintes).toEqual([]);
});

test('fermer juste après un lâcher : l’astre en chute n’est pas perdu', async () => {
  jeu = await ouvrir({ profil, donnees: { 'pilastre.regles-vues': true } });
  await jouerOuReprendre(jeu.page);
  await lacherEn(jeu.page, await cadre(jeu.page), 7);
  await jeu.page.waitForTimeout(150);
  await jeu.fermer();

  jeu = await ouvrir({ profil });
  await jouerOuReprendre(jeu.page);
  const partie = await attendrePartie(jeu.page, auRepos);
  expect(partie.astres).toHaveLength(1);
  expect(partie.astres[0]!.x).toBeCloseTo(7, 0);
  expect(partie.astres[0]!.y).toBeGreaterThan(9);
});

test('ouvert deux fois : la fenêtre oubliée cède la main et n’écrase rien', async () => {
  jeu = await ouvrir({ profil, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 40 }) } });
  const premiere = jeu.page;
  await jouerOuReprendre(premiere);
  await premiere.waitForTimeout(300);

  const seconde = await jeu.contexte.newPage();
  surveiller(jeu, seconde);
  await seconde.goto(ADRESSE);
  await jouerOuReprendre(seconde);
  await lacherEn(seconde, await cadre(seconde), 5);
  await seconde.waitForTimeout(1500);
  const recente = (await lirePartie(seconde))!;
  expect(recente.bilan.lachers).toBe(5);

  await premiere.bringToFront();
  await expect.poll(() => premiere.getByRole('dialog', { name: 'La partie continue ailleurs' }).isVisible()).toBe(true);
  await premiere.waitForTimeout(1500);
  expect((await lirePartie(premiere))!.bilan.lachers).toBe(5);

  await premiere.getByRole('button', { name: 'Reprendre ici' }).click();
  await premiere.waitForTimeout(500);
  expect(await premiere.getByRole('dialog').count()).toBe(0);
  expect((await lirePartie(premiere))!.astres.length).toBe(recente.astres.length);
  expect(jeu.plaintes).toEqual([]);
});

test('abandonner une partie demande confirmation et garde son score', async () => {
  jeu = await ouvrir({ profil, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 87 }) } });
  const { page } = jeu;
  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  const dialogue = page.getByRole('dialog', { name: 'Commencer une nouvelle partie ?' });
  await dialogue.getByRole('button', { name: 'Garder ma partie' }).click();
  expect((await lirePartie(page))!.score).toBe(87);

  await page.getByRole('button', { name: 'Nouvelle partie' }).click();
  await dialogue.getByRole('button', { name: 'Nouvelle partie' }).click();
  await page.waitForTimeout(400);
  expect((await lirePartie(page))!.score).toBe(0);
  expect((await lirePalmares(page))!.meilleures.map((m) => m.score)).toEqual([87]);
});

test('une touche Entrée de trop n’abandonne pas la partie en cours', async () => {
  jeu = await ouvrir({ profil, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': situation(QUATRE_ASTRES, { score: 87 }) } });
  const { page } = jeu;
  await page.getByRole('button', { name: 'Nouvelle partie' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Commencer une nouvelle partie ?' }).waitFor();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  expect((await lirePartie(page))!.score).toBe(87);
  expect(await page.locator('.accueil').isVisible()).toBe(true);
});

test('un accueil resté ouvert suit ce qui se passe dans l’autre fenêtre : points gagnés, puis données effacées', async () => {
  const deuxPlutons = situation([[1, 4.9, HAUTEUR - fiche(1).rayon], [1, 4.9 + 2 * fiche(1).rayon - 0.01, HAUTEUR - fiche(1).rayon]], { score: 40 });
  jeu = await ouvrir({ profil, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': deuxPlutons } });
  const accueil = jeu.page;
  const principal = () => accueil.locator('.menu .principal').innerText();
  expect(await principal()).toMatch(/40\s+points/);
  const seconde = await jeu.contexte.newPage();
  surveiller(jeu, seconde);
  await seconde.goto(ADRESSE);
  await jouerOuReprendre(seconde);
  await expect.poll(principal).toMatch(/41\s+points/);

  await seconde.keyboard.press('Escape');
  await seconde.getByRole('button', { name: 'Réglages' }).click();
  await seconde.getByRole('button', { name: 'Tout effacer' }).click();
  await seconde.getByRole('dialog', { name: 'Effacer toutes les données ?' }).getByRole('button', { name: 'Tout effacer' }).click();
  await expect.poll(principal).toBe('Jouer');
  expect(jeu.plaintes).toEqual([]);
});
