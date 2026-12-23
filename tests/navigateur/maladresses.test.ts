import type { Locator, Page } from 'playwright';
import { test, type ExpectStatic, type TestContext } from 'vitest';
import { LARGEUR } from '../../src/jeu/constantes.ts';
import type { SauvegardePartie } from '../../src/jeu/sauvegarde.ts';
import { ADRESSE, attendrePartie, cadre, jouerOuReprendre, lirePartie, lireStockage, ouvrir, surveiller, type Jeu } from './outils.ts';
import { QUATRE_ASTRES, auBordDeLaDefaite, situation } from './situations.ts';

/** Un geste de trop, trop rapide ou à côté ne doit jamais rien coûter au joueur. */

type Essai = (jeu: Jeu, expect: ExpectStatic) => Promise<void>;

function avec(partie: SauvegardePartie, [largeur, hauteur]: readonly [number, number], essai: Essai) {
  return async ({ expect }: Pick<TestContext, 'expect'>): Promise<void> => {
    const jeu = await ouvrir({ largeur, hauteur, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': partie } });
    try {
      await essai(jeu, expect);
      expect(jeu.plaintes).toEqual([]);
    } finally {
      await jeu.fermer();
    }
  };
}

const GRAND = [1920, 950] as const;
const MOYEN = [1280, 720] as const;
const PETIT = [900, 560] as const;
const POSEE = situation(QUATRE_ASTRES, { score: 60 });

/** Colonne posée au milieu, dont le dernier astre se dresse loin au-dessus du grattoir. */
const COLONNE = situation([[11, 5, 9.05], [10, 5, 3.68], [5, 5, 0.28], [3, 5, -1.34]]);

const dialogues = (page: Page) => page.getByRole('dialog').count();
const lachers = async (page: Page) => (await lirePartie(page))!.bilan.lachers;

/** Double-clic d'une vraie souris, à un endroit précis d'un bouton. */
async function doubleClic(page: Page, bouton: Locator, partX = 0.5, partY = 0.5): Promise<void> {
  const { x, y, width, height } = (await bouton.boundingBox())!;
  await page.mouse.dblclick(x + width * partX, y + height * partY, { delay: 40 });
}

/** Touche gardée enfoncée : un appui puis des répétitions automatiques. */
async function maintenir(page: Page, touche: string, repetitions = 6): Promise<void> {
  for (let i = 0; i <= repetitions; i++) {
    await page.keyboard.down(touche);
    await page.waitForTimeout(35);
  }
  await page.keyboard.up(touche);
}

for (const taille of [GRAND, MOYEN]) {
  test.concurrent(`double-clic ou Entrée maintenue sur « Tout effacer » en ${taille.join(' × ')} : rien n’est effacé`,
    avec(POSEE, taille, async ({ page }, expect) => {
      await page.getByRole('button', { name: 'Réglages' }).click();
      const effacer = page.getByRole('button', { name: 'Tout effacer' });
      const confirmation = page.getByRole('dialog', { name: 'Effacer toutes les données ?' });
      for (const [partX, partY] of [[0.15, 0.2], [0.5, 0.5], [0.85, 0.8]] as const) {
        await doubleClic(page, effacer, partX, partY);
        await page.waitForTimeout(120);
        expect((await lirePartie(page))?.score, `double-clic en ${partX}, ${partY}`).toBe(60);
        if (await confirmation.isVisible()) await confirmation.getByRole('button', { name: 'Garder mes données' }).click();
      }
      await effacer.focus();
      await maintenir(page, 'Enter');
      expect((await lirePartie(page))?.score, 'Entrée maintenue').toBe(60);
    }));
}

test.concurrent('Échap maintenue ouvre la pause une seule fois', avec(POSEE, MOYEN, async ({ page }, expect) => {
  await jouerOuReprendre(page);
  const ouvertures = await page.evaluateHandle(() => {
    const compte = { total: 0 };
    new MutationObserver((changements) => {
      for (const { addedNodes } of changements) compte.total += [...addedNodes].filter((n) => n.nodeName === 'DIALOG').length;
    }).observe(document.body, { childList: true });
    return compte;
  });
  await maintenir(page, 'Escape', 12);
  expect((await ouvertures.jsonValue()).total).toBe(1);
  expect(await page.getByRole('dialog', { name: 'Pause' }).isVisible()).toBe(true);
}));

test.concurrent('un double-clic qui ferme un dialogue ou une visée ne lâche aucun astre',
  avec(POSEE, [800, 600], async ({ page }, expect) => {
    await doubleClic(page, page.getByRole('button', { name: /Reprendre/ }));
    await page.waitForTimeout(500);
    expect(await lachers(page), 'depuis l’accueil').toBe(4);

    await page.keyboard.press('Escape');
    await doubleClic(page, page.getByRole('button', { name: 'Reprendre' }));
    await page.waitForTimeout(500);
    expect(await lachers(page), 'depuis la pause').toBe(4);

    await page.keyboard.press('1');
    await doubleClic(page, page.getByRole('button', { name: 'Annuler' }));
    await page.waitForTimeout(500);
    expect(await lachers(page), 'depuis une visée').toBe(4);
  }));

test.concurrent('un clic donné trop tôt est oublié si une pause ou une visée s’ouvre',
  avec(POSEE, MOYEN, async ({ page }, expect) => {
    await jouerOuReprendre(page);
    await page.waitForTimeout(600);
    for (const touche of ['Escape', '1']) {
      const avant = await lachers(page);
      const point = (await cadre(page)).versEcran(5, 3);
      await page.mouse.move(point.x, point.y);
      await page.mouse.click(point.x, point.y);
      await page.waitForTimeout(370);
      await page.mouse.click(point.x, point.y);
      await page.keyboard.press(touche);
      await page.waitForTimeout(900);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(900);
      expect(await lachers(page), `après ${touche}`).toBe(avant + 1);
    }
  }));

for (const taille of [GRAND, [1366, 640], PETIT] as const) {
  test.concurrent(`viser au-delà des parois en ${taille.join(' × ')} : le clic lâche contre la paroi`,
    avec(POSEE, taille, async ({ page }, expect) => {
      await jouerOuReprendre(page);
      await page.waitForTimeout(600);
      const repere = await cadre(page);
      for (const [i, x] of [LARGEUR, 0].entries()) {
        const paroi = repere.versEcran(x, 1);
        await page.mouse.move(paroi.x + (x === 0 ? -26 : 26), paroi.y);
        await page.mouse.down();
        await page.mouse.up();
        const partie = await attendrePartie(page, (p) => p.bilan.lachers === 5 + i);
        const lache = partie.astres.at(-1)!;
        expect(Math.abs(lache.x - x)).toBeLessThan(1.1);
        await page.waitForTimeout(700);
      }
    }));
}

for (const taille of [GRAND, PETIT, [420, 800]] as const) {
  test.concurrent(`rater un bouton de quelques pixels en ${taille.join(' × ')} : le bouton répond quand même, aucun astre n’est lâché`,
    avec(POSEE, taille, async ({ page }, expect) => {
      await jouerOuReprendre(page);
      await page.waitForTimeout(600);
      const objet = (await page.getByRole('button', { name: /^Étoile/ }).boundingBox())!;
      for (const [x, y] of [[objet.x + 20, objet.y - 1.5], [objet.x + 20, objet.y + objet.height + 1.5]] as const) {
        await page.mouse.click(x, y);
        await page.locator('.consigne:not([hidden])').waitFor();
        await page.keyboard.press('Escape');
      }
      const pause = (await page.getByRole('button', { name: 'Pause' }).boundingBox())!;
      await page.mouse.click(pause.x - 5, pause.y + pause.height / 2);
      await page.getByRole('dialog', { name: 'Pause' }).waitFor({ timeout: 2000 });
      expect(await lachers(page)).toBe(4);
    }));
}

test.concurrent('passer sur un bouton d’objet ne déplace plus le satellite',
  avec(POSEE, PETIT, async ({ page }, expect) => {
    await jouerOuReprendre(page);
    const milieu = (await cadre(page)).versEcran(3, 3);
    await page.mouse.move(milieu.x, milieu.y);
    const { x, y, width, height } = (await page.getByRole('button', { name: /^Météorite/ }).boundingBox())!;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.waitForTimeout(1200);
    expect((await lirePartie(page))!.visee).toBeCloseTo(3, 0);
  }));

for (const taille of [PETIT, [640, 480], [500, 500], [420, 800], [360, 640], [960, 410]] as const) {
  test.concurrent(`météorite sur l’astre qui dépasse en ${taille.join(' × ')} : la consigne ne le cache pas`,
    avec(COLONNE, taille, async ({ page }, expect) => {
      await jouerOuReprendre(page);
      await page.waitForTimeout(350);
      await page.keyboard.press('1');
      const partie = (await lirePartie(page))!;
      const haut = partie.astres.reduce((a, b) => (b.y < a.y ? b : a));
      const point = (await cadre(page)).versEcran(haut.x, haut.y);
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.className, point)).not.toMatch(/consigne|bouton/);
      await page.mouse.move(point.x, point.y);
      await page.waitForTimeout(80);
      await page.mouse.down();
      await page.mouse.up();
      const apres = await attendrePartie(page, (p) => p.objets.meteorite === 0);
      expect(apres.astres.some(({ id }) => id === haut.id)).toBe(false);
    }));
}

test.concurrent('au clavier, prendre un objet désigne aussitôt une cible',
  avec(POSEE, MOYEN, async ({ page }, expect) => {
    await jouerOuReprendre(page);
    await page.waitForTimeout(250);
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
    const partie = await attendrePartie(page, (p) => p.objets.meteorite === 0);
    expect(partie.astres).toHaveLength(3);
  }));

test.concurrent('une pause pendant le vol de la météorite la suspend vraiment',
  avec(POSEE, MOYEN, async ({ page }, expect) => {
    await jouerOuReprendre(page);
    await page.waitForTimeout(250);
    await page.keyboard.press('1');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    await page.keyboard.press('Escape');
    const image = () => page.evaluate(() => new Promise<string>((rendre) => {
      requestAnimationFrame(() => requestAnimationFrame(() => rendre(document.querySelector('canvas')!.toDataURL())));
    }));
    const debut = await image();
    await page.waitForTimeout(700);
    expect(await image()).toBe(debut);
    expect((await lirePartie(page))!.objets.meteorite).toBe(1);
    await page.keyboard.press('Escape');
    await attendrePartie(page, (p) => p.objets.meteorite === 0);
  }));

test.concurrent('redemander une onde pendant l’onde n’en coûte pas une seconde, et le jeu le dit',
  avec({ ...POSEE, objets: { meteorite: 1, etoile: 1, onde: 2 } }, MOYEN, async ({ page }, expect) => {
    await jouerOuReprendre(page);
    await page.waitForTimeout(250);
    await page.keyboard.press('3');
    await page.waitForTimeout(300);
    await page.keyboard.press('3');
    await expect.poll(() => page.locator('.bandeau').innerText()).toContain('secoue déjà');
    await page.waitForTimeout(400);
    expect((await lirePartie(page))!.objets.onde).toBe(1);
  }));

/** Ouvre une seconde fenêtre du jeu, qui prend la main sur la partie. */
async function reprendreDansUneAutre(jeu: Jeu): Promise<Page> {
  const autre = await jeu.contexte.newPage();
  surveiller(jeu, autre);
  await autre.goto(ADRESSE);
  await jouerOuReprendre(autre);
  await autre.waitForTimeout(400);
  return autre;
}

test.concurrent('« La partie continue ailleurs » : Échap répétée ne fige pas la fenêtre',
  avec(POSEE, MOYEN, async (jeu, expect) => {
    const { page } = jeu;
    await jouerOuReprendre(page);
    await reprendreDansUneAutre(jeu);
    await page.bringToFront();
    const dialogue = page.getByRole('dialog', { name: 'La partie continue ailleurs' });
    await dialogue.waitFor();
    for (let i = 0; i < 4; i++) await page.keyboard.press('Escape');
    expect(await dialogue.isVisible()).toBe(true);
    await page.getByRole('button', { name: 'Reprendre ici' }).click();
    await page.waitForTimeout(500);
    await page.keyboard.press('Space');
    await attendrePartie(page, (p) => p.bilan.lachers === 5);
  }));

test.concurrent('céder la main pendant une pause ne laisse aucun dialogue derrière soi',
  avec(POSEE, MOYEN, async (jeu, expect) => {
    const { page } = jeu;
    await jouerOuReprendre(page);
    await page.keyboard.press('Escape');
    await reprendreDansUneAutre(jeu);
    await page.bringToFront();
    await page.getByRole('dialog', { name: 'La partie continue ailleurs' }).waitFor();
    expect(await dialogues(page)).toBe(1);
    await page.getByRole('dialog', { name: 'La partie continue ailleurs' }).getByRole('button', { name: 'Accueil' }).click();
    expect(await dialogues(page)).toBe(0);
    expect(await page.locator('.accueil').isVisible()).toBe(true);
  }));

test.concurrent('« Rejouer » demande avant d’écraser la partie commencée dans une autre fenêtre',
  avec(auBordDeLaDefaite(), MOYEN, async (jeu, expect) => {
    const { page } = jeu;
    await jouerOuReprendre(page);
    await page.waitForSelector('.fin:not([hidden])');
    const autre = await reprendreDansUneAutre(jeu);
    for (let i = 0; i < 2; i++) {
      await autre.keyboard.press('Space');
      await autre.waitForTimeout(800);
    }
    await page.bringToFront();
    await page.getByRole('button', { name: 'Rejouer' }).click();
    await page.getByRole('dialog', { name: 'Commencer une nouvelle partie ?' }).waitFor();
    expect(await lachers(page)).toBe(2);
    await page.getByRole('button', { name: 'Nouvelle partie' }).click();
    await page.waitForTimeout(400);
    expect(await lachers(page)).toBe(0);
    expect((await lireStockage<{ stats: { parties: number } }>(page, 'pilastre.palmares'))!.stats.parties).toBe(2);
  }));
