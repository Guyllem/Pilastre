import type { Page } from 'playwright';
import { test } from 'vitest';
import { cadre, jouerOuReprendre, ouvrir } from './outils.ts';
import { auBordDeLaDefaite, boitePleine } from './situations.ts';

const PANNEAUX = ['.panneau-score', '.fusions', '.zone-jeu', '.ensuite', '.panneau-objets', '.pause'];

/** Éléments visibles qui sortent de la fenêtre, et textes coupés par leur propre boîte. */
function debordements(selecteur: string): string[] {
  const nom = (e: Element) => `${e.tagName.toLowerCase()}.${e.className} « ${(e.textContent ?? '').trim().slice(0, 24)} »`;
  const problemes: string[] = [];
  for (const e of document.querySelectorAll(`${selecteur}, ${selecteur} *`)) {
    if (e.closest('svg, .vignette, .lecture, .bandeau')) continue;
    const { left, top, right, bottom, width, height } = e.getBoundingClientRect();
    if (width === 0 || height === 0) continue;
    const defile = e.closest('.scores-contenu, dialog, .fin');
    if (left < -1 || right > innerWidth + 1) problemes.push(`hors largeur : ${nom(e)}`);
    if (!defile && (top < -1 || bottom > innerHeight + 1)) problemes.push(`hors hauteur : ${nom(e)}`);
    if (e.childElementCount === 0 && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') {
      problemes.push(`texte coupé : ${nom(e)}`);
    }
  }
  return problemes;
}

/** Paires de panneaux qui se recouvrent à l'écran. */
function chevauchements(selecteurs: string[]): string[] {
  const boites = selecteurs.map((s) => ({ s, r: document.querySelector(s)!.getBoundingClientRect() }));
  return boites.flatMap((a, i) =>
    boites.slice(i + 1).flatMap((b) => {
      const largeur = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const hauteur = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      return largeur > 1 && hauteur > 1 ? [`${a.s} et ${b.s} (${Math.round(largeur)} × ${Math.round(hauteur)})`] : [];
    }),
  );
}

const TAILLES = [
  [2560, 1300], [1920, 950], [1366, 640], [1024, 700], [900, 560], [800, 480], [640, 480], [700, 900], [420, 800], [360, 640],
] as const;

/** Partie bien remplie, scores à cinq chiffres et libellé de palier le plus long : le cas le plus encombré. */
const DONNEES = {
  'pilastre.regles-vues': true,
  'pilastre.partie': { ...boitePleine(), score: 12480, objets: { meteorite: 3, etoile: 3, onde: 0 } },
  'pilastre.palmares': {
    meilleures: Array.from({ length: 10 }, (_, i) => ({ score: 15000 - i * 900, date: 1_790_000_000_000 - i * 9e7, plusGrand: 11 - i })),
    stats: { parties: 40, points: 90000, fusions: 9000, lachers: 12000, supernovas: 2, objetsUtilises: 130, duree: 40000, plusGrand: 11 },
  },
};

const ouvrirDialogue = (nom: string) => (page: Page) => page.getByRole('button', { name: nom }).click();

test.concurrent.for([
  ['accueil', '.accueil', async () => undefined],
  ['règles', 'dialog', ouvrirDialogue('Règles')],
  ['réglages', 'dialog', ouvrirDialogue('Réglages')],
  ['scores', '.scores', ouvrirDialogue('Scores')],
  ['partie', '.partie', jouerOuReprendre],
  ['pause', 'dialog', async (page: Page) => {
    await jouerOuReprendre(page);
    await page.keyboard.press('Escape');
  }],
  ['fin de partie', '.fin', async (page: Page) => {
    await page.evaluate((partie) => localStorage.setItem('pilastre.partie', JSON.stringify(partie)), auBordDeLaDefaite({ score: 12480 }));
    await jouerOuReprendre(page);
    await page.waitForSelector('.fin:not([hidden])');
  }],
] as const)('%s : rien ne déborde, de 360 à 2560 pixels de large', async ([, selecteur, aller], { expect }) => {
  const jeu = await ouvrir({ donnees: DONNEES });
  const { page } = jeu;
  await aller(page);
  if (selecteur === 'dialog') {
    await page.waitForSelector('dialog[open]');
    expect(await page.locator('dialog').evaluate((d) => d.scrollTop), 'le dialogue s’ouvre en haut').toBe(0);
  }
  for (const [largeur, hauteur] of TAILLES) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    await page.waitForTimeout(150);
    expect(await page.evaluate(debordements, selecteur), `${largeur} × ${hauteur}`).toEqual([]);
    if (selecteur === '.partie') {
      expect(await page.evaluate(chevauchements, PANNEAUX), `${largeur} × ${hauteur}`).toEqual([]);
      expect((await cadre(page)).echelle, `taille de la boîte en ${largeur} × ${hauteur}`).toBeGreaterThan(18);
    }
  }
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});
