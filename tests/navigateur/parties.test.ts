import { test, type ExpectStatic } from 'vitest';
import { fiche } from '../../src/jeu/niveaux.ts';
import { inscrire, PALMARES_VIDE } from '../../src/jeu/palmares.ts';
import { bonneAbscisse, cadre, jouerOuReprendre, lacherEn, lirePalmares, lirePartie, ouvrir, type Jeu } from './outils.ts';
import { auBordDeLaDefaite } from './situations.ts';

const chiffres = (texte: string | null) => Number((texte ?? '').replace(/\D/g, ''));

/** Joue à la souris jusqu'à la défaite et rend le dernier score vu en cours de partie. */
async function jouerJusquAuBout(page: Jeu['page'], habile: boolean): Promise<number> {
  const repere = await cadre(page);
  let score = 0;
  for (let i = 0; i < 1500; i++) {
    const partie = await lirePartie(page);
    if (!partie) break;
    score = partie.score;
    if (partie.courant !== null) await lacherEn(page, repere, habile ? bonneAbscisse(partie) : 1 + ((i * 3.7) % 8));
    await page.waitForTimeout(20);
  }
  return score;
}

/** Compare l'écran de fin au tableau des scores enregistré, et rend le score de la partie. */
async function verifierLaFin(page: Jeu['page'], expect: ExpectStatic, dernierVu: number, recordAvant: number): Promise<number> {
  const fin = page.locator('.fin');
  await fin.waitFor({ state: 'visible', timeout: 10_000 });
  const { score, plusGrand } = [...(await lirePalmares(page))!.meilleures].sort((a, b) => b.date - a.date)[0]!;
  expect(score).toBeGreaterThanOrEqual(dernierVu);
  expect(await lirePartie(page)).toBeNull();
  expect(chiffres(await fin.locator('.fin-score').textContent())).toBe(score);
  const texte = await fin.innerText();
  if (recordAvant === 0) expect(texte).toContain('Premier score inscrit');
  else if (score > recordAvant) expect(texte).toMatch(/Nouveau record[\s\S]*Record battu de/);
  else expect(texte).toMatch(/À .* points? du record/);
  expect(texte).toContain(fiche(plusGrand).nom);
  return score;
}

const PETITE_FENETRE = { largeur: 800, hauteur: 600, accelere: true };

test.concurrent('perdre, rejouer, perdre encore : bilan, écart au record et tableau des scores', async ({ expect }) => {
  const jeu = await ouvrir({ ...PETITE_FENETRE, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': auBordDeLaDefaite() } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  const premier = await verifierLaFin(page, expect, await jouerJusquAuBout(page, false), 0);
  const boutonsActifs = await page
    .locator('.partie button')
    .evaluateAll((boutons) => boutons.filter((b) => b.checkVisibility() && !b.closest('[inert]')).map((b) => b.textContent));
  expect(boutonsActifs).toEqual(['Rejouer', 'Scores', 'Accueil']);
  await page.getByRole('button', { name: 'Rejouer' }).click();
  const second = await verifierLaFin(page, expect, await jouerJusquAuBout(page, false), premier);

  await page.locator('.fin').getByRole('button', { name: 'Scores' }).click();
  const affiches = await page.locator('.scores-points').allTextContents();
  expect(affiches.map(chiffres)).toEqual([premier, second].sort((a, b) => b - a));
  expect(await page.locator('tr.nouvelle').count()).toBe(1);
  expect(await page.locator('.scores-date time').first().getAttribute('datetime')).toMatch(/^\d{4}-\d\d-\d\dT/);
  expect((await lirePalmares(page))!.stats.parties).toBe(2);
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

test.concurrent('une partie appliquée, de la boîte vide à la défaite, bat le record et l’annonce', async ({ expect }) => {
  const { palmares } = inscrire(PALMARES_VIDE, {
    score: 90, date: 1_790_000_000_000, plusGrand: 5, fusions: 20, lachers: 40, supernovas: 0, objetsUtilises: 0, duree: 60,
  });
  const jeu = await ouvrir({ ...PETITE_FENETRE, donnees: { 'pilastre.regles-vues': true, 'pilastre.palmares': palmares } });
  const { page } = jeu;
  await page.evaluate(() => {
    const bandeau = document.querySelector('.bandeau')!;
    const annonces: string[] = [];
    new MutationObserver(() => annonces.push(bandeau.textContent!)).observe(bandeau, { childList: true });
    Object.assign(window, { annonces });
  });
  await jouerOuReprendre(page);
  const score = await verifierLaFin(page, expect, await jouerJusquAuBout(page, true), 90);
  expect(score).toBeGreaterThan(400);
  expect(await page.evaluate(() => (window as unknown as { annonces: string[] }).annonces)).toContain('Nouveau record !');
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

test.concurrent('marteler Espace au moment de la défaite ne relance pas la partie sans qu’on voie son score', async ({ expect }) => {
  const jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': auBordDeLaDefaite() } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  const fin = page.locator('.fin');
  for (let i = 0; i < 200 && !(await fin.isVisible()); i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(30);
  }
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  expect(await fin.isVisible()).toBe(true);
  await page.keyboard.press('Enter');
  await expect.poll(() => fin.isVisible()).toBe(false);
  expect((await lirePartie(page))!.score).toBe(0);
  await jeu.fermer();
});
