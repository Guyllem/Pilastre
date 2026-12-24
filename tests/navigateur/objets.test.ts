import { test, type ExpectStatic, type TestContext } from 'vitest';
import { HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { attendrePartie, cadre, fairePasser, jouerOuReprendre, lirePartie, noterLesAnnonces, ouvrir, type Jeu } from './outils.ts';
import { QUATRE_ASTRES, situation } from './situations.ts';

type Essai = (page: Jeu['page'], expect: ExpectStatic, annonces: () => Promise<string[]>) => Promise<void>;

/** Test qui ouvre le jeu sur une partie préparée, joue l'essai, et vérifie que la console est restée muette. */
function avec(partie: ReturnType<typeof situation>, essai: Essai) {
  return async ({ expect }: Pick<TestContext, 'expect'>): Promise<void> => {
    const jeu = await ouvrir({ donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': partie } });
    try {
      const annonces = await noterLesAnnonces(jeu.page);
      await jouerOuReprendre(jeu.page);
      await jeu.page.waitForTimeout(250);
      await essai(jeu.page, expect, annonces);
      expect(jeu.plaintes).toEqual([]);
    } finally {
      await jeu.fermer();
    }
  };
}

async function cliquerSur(page: Jeu['page'], x: number, y: number): Promise<void> {
  const point = (await cadre(page)).versEcran(x, y);
  await page.mouse.move(point.x, point.y);
  await page.waitForTimeout(80);
  await page.mouse.down();
  await page.mouse.up();
}

const niveaux = (partie: ReturnType<typeof situation>) => partie.astres.map((a) => a.niveau).sort((a, b) => a - b);
const consigne = (page: Jeu['page']) => page.locator('.consigne');
const bandeau = (page: Jeu['page']) => page.locator('.bandeau').innerText();

test.concurrent('météorite à la souris : on choisit, on clique, l’astre disparaît',
  avec(situation(QUATRE_ASTRES), async (page, expect) => {
    await page.getByRole('button', { name: /^Météorite/ }).click();
    await expect.poll(() => consigne(page).innerText()).toContain('Quel astre détruire ?');
    await cliquerSur(page, 3.8, HAUTEUR - 1.1);
    const partie = await attendrePartie(page, (p) => p.objets.meteorite === 0);
    expect(niveaux(partie)).toEqual([3, 4, 5]);
    expect(partie.objets).toEqual({ meteorite: 0, etoile: 1, onde: 1 });
    expect(await consigne(page).isVisible()).toBe(false);
  }));

test.concurrent('étoile filante au clavier : l’astre choisi grandit d’un niveau',
  avec(situation([QUATRE_ASTRES[1]!]), async (page, expect) => {
    await page.keyboard.press('2');
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(100);
    await page.keyboard.press('Enter');
    const partie = await attendrePartie(page, (p) => p.objets.etoile === 0);
    expect(niveaux(partie)).toEqual([7]);
  }));

test.concurrent('prendre un objet pendant l’onde la laisse finir de secouer, puis le temps se fige',
  avec(situation(QUATRE_ASTRES), async (page, expect) => {
    await page.keyboard.press('3');
    await page.waitForTimeout(200);
    await page.keyboard.press('1');
    await expect.poll(() => consigne(page).isVisible()).toBe(true);
    await page.waitForTimeout(3000);
    expect(await consigne(page).isVisible()).toBe(true);
    await page.keyboard.press('p');
    await page.getByRole('dialog', { name: 'Pause' }).waitFor();
    const partie = (await lirePartie(page))!;
    expect(partie.onde).toBe(0);
    expect(partie.objets).toEqual({ meteorite: 1, etoile: 1, onde: 0 });
    expect(partie.bilan.duree).toBeLessThan(2.6);
  }));

test.concurrent('onde gravitationnelle : effet immédiat sur toute la boîte, puis le calme',
  avec(situation(QUATRE_ASTRES), async (page, expect) => {
    await page.getByRole('button', { name: /^Onde/ }).click();
    const pendant = await attendrePartie(page, (p) => p.onde > 0 && p.onde < 1);
    expect(pendant.objets.onde).toBe(0);
    expect(pendant.astres.filter((a) => Math.hypot(a.vx, a.vy) > 0.3).length).toBeGreaterThanOrEqual(3);
    await attendrePartie(page, (p) => p.onde === 0);
  }));

test.concurrent.for([
  ['Échap', (page: Jeu['page']) => page.keyboard.press('Escape')],
  ['le bouton Annuler', (page: Jeu['page']) => page.getByRole('button', { name: 'Annuler' }).click()],
  ['un clic droit', (page: Jeu['page']) => page.locator('.zone-jeu').click({ button: 'right' })],
  ['un second clic sur l’objet', (page: Jeu['page']) => page.getByRole('button', { name: /^Météorite/ }).click()],
] as const)('annuler avec %s ne coûte rien', ([, annuler], contexte) =>
  avec(situation(QUATRE_ASTRES), async (page, expect) => {
    await page.getByRole('button', { name: /^Météorite/ }).click();
    await expect.poll(() => consigne(page).isVisible()).toBe(true);
    await annuler(page);
    await expect.poll(() => consigne(page).isVisible()).toBe(false);
    await page.waitForTimeout(1200);
    const partie = (await lirePartie(page))!;
    expect(partie.objets).toEqual({ meteorite: 1, etoile: 1, onde: 1 });
    expect(partie.astres).toHaveLength(4);
    expect(partie.bilan.lachers).toBe(4);
  })(contexte));

test.concurrent('cliquer dans le vide pendant la visée ne fait rien : ni lâcher, ni objet perdu',
  avec(situation(QUATRE_ASTRES), async (page, expect) => {
    await page.keyboard.press('1');
    await cliquerSur(page, 5, 3);
    await page.waitForTimeout(400);
    expect(await consigne(page).isVisible()).toBe(true);
    const partie = (await lirePartie(page))!;
    expect(partie.bilan.lachers).toBe(4);
    expect(partie.objets.meteorite).toBe(1);
  }));

test.concurrent('l’étoile filante est refusée sur le Soleil, avec une explication',
  avec(situation([[11, 5, HAUTEUR - fiche(11).rayon]]), async (page, expect) => {
    await page.keyboard.press('2');
    await cliquerSur(page, 5, HAUTEUR - 3);
    await expect.poll(() => bandeau(page)).toContain('Le Soleil est déjà au sommet');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    const partie = (await lirePartie(page))!;
    expect(niveaux(partie)).toEqual([11]);
    expect(partie.objets.etoile).toBe(1);
  }));

const vide = situation([], { objets: { meteorite: 0, etoile: 1, onde: 1 } });

test.concurrent('un objet épuisé et une boîte vide sont refusés avec une raison',
  avec({ ...vide, bilan: { ...vide.bilan, lachers: 1 } }, async (page, expect) => {
    await page.keyboard.press('1');
    await expect.poll(() => bandeau(page)).toContain('Plus de météorite');
    await page.keyboard.press('3');
    await expect.poll(() => bandeau(page)).toContain('La boîte est encore vide');
    expect((await lirePartie(page))!.objets.onde).toBe(1);
  }));

/** Deux Soleils ne tiennent dans la boîte qu'en biais : le second s'appuie sur le premier. */
const r = fiche(11).rayon;
const appui = HAUTEUR - r - Math.sqrt((2 * r) ** 2 - (LARGEUR - 2 * r) ** 2);

test.concurrent('deux Soleils : la supernova rapporte son bonus, rend des objets et tout est annoncé',
  avec(situation([[11, r, HAUTEUR - r], [11, LARGEUR - r, appui]]), async (page, expect, annonces) => {
    const partie = await attendrePartie(page, (p) => p.score > 0);
    expect(partie.score).toBe(1000);
    expect(partie.astres).toEqual([]);
    expect(partie.bilan.supernovas).toBe(1);
    expect(partie.objets).toEqual({ meteorite: 2, etoile: 2, onde: 1 });
    await expect.poll(annonces, { timeout: 8000 }).toEqual([
      'Supernova !',
      'Tu gagnes une météorite',
      'Tu gagnes une étoile filante',
    ]);
  }));

/** Centre du viseur tel qu'il est dessiné, en unités du monde : seul grand tracé vermillon à l'intérieur de la boîte. */
async function centreDuViseur(page: Jeu['page']): Promise<{ x: number; y: number } | null> {
  const repere = await cadre(page);
  const [debut, fin] = [repere.versEcran(0.5, 1), repere.versEcran(LARGEUR - 0.5, HAUTEUR - 0.2)];
  const centre = await page.evaluate(([x0, y0, x1, y1]) => {
    const copie = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    copie.canvas.width = x1 - x0;
    copie.canvas.height = y1 - y0;
    copie.drawImage(document.querySelector('canvas')!, -x0, -y0);
    const { data, width } = copie.getImageData(0, 0, x1 - x0, y1 - y0);
    let [nombre, x, y] = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i]! - 228) + Math.abs(data[i + 1]! - 83) + Math.abs(data[i + 2]! - 47) > 20) continue;
      nombre++;
      x += (i / 4) % width;
      y += Math.floor(i / 4 / width);
    }
    return nombre < 200 ? null : { x: x0 + x / nombre, y: y0 + y / nombre };
  }, [Math.round(debut.x), Math.round(debut.y), Math.round(fin.x), Math.round(fin.y)] as const);
  return centre && repere.versMonde(centre.x, centre.y);
}

test.concurrent('viser pendant une onde : l’astre encadré est toujours celui qui passe sous la souris', async ({ expect }) => {
  const partie = situation([[7, 1.5, HAUTEUR - fiche(7).rayon], [8, 8, HAUTEUR - fiche(8).rayon], [3, 4.6, 0.7]]);
  const jeu = await ouvrir({ manuelle: true, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': partie } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  await fairePasser(page, 0.05);
  const souris = { x: 4.6, y: 6 };
  const point = (await cadre(page)).versEcran(souris.x, souris.y);
  await page.keyboard.press('3');
  await page.keyboard.press('1');
  await page.mouse.move(point.x, point.y);
  const vus: boolean[] = [];
  for (let i = 1; i <= 30; i++) {
    await fairePasser(page, 0.05);
    await page.evaluate(() => void window.dispatchEvent(new Event('pagehide')));
    const mercure = (await lirePartie(page))!.astres.find(({ niveau }) => niveau === 3)!;
    const ecart = Math.hypot(mercure.x - souris.x, mercure.y - souris.y) - fiche(3).rayon;
    if (Math.abs(ecart - 0.3) < 0.05) continue;
    const viseur = await centreDuViseur(page);
    vus.push(ecart < 0.3);
    if (ecart > 0.3) expect(viseur, `à ${i * 50} ms, rien sous la souris`).toBeNull();
    else expect(Math.hypot(viseur!.x - mercure.x, viseur!.y - mercure.y), `à ${i * 50} ms, Mercure sous la souris`).toBeLessThan(0.8);
  }
  expect([vus[0], vus.includes(true), vus.at(-1)]).toEqual([false, true, false]);
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

test.concurrent('prendre un objet pendant l’effondrement d’une supernova n’en laisse rien à l’écran', async ({ expect }) => {
  const partie = situation([[11, r, HAUTEUR - r], [11, LARGEUR - r, appui], [1, LARGEUR - 0.4, HAUTEUR - 0.38]], { visee: 0.6, courant: 1 });
  const jeu = await ouvrir({ manuelle: true, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': partie } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  const eclate = (await cadre(page)).versEcran(LARGEUR / 2, (HAUTEUR - r + appui) / 2);
  const coeur = () => page.screenshot({ clip: { x: eclate.x - 25, y: eclate.y - 25, width: 50, height: 50 } });
  for (const cadence of [120, 144, 240]) {
    await fairePasser(page, 0.25, cadence);
    await page.keyboard.press('1');
    await fairePasser(page, 6, cadence);
    expect(await consigne(page).isVisible()).toBe(true);
    const pendant = await coeur();
    await page.keyboard.press('Escape');
    await fairePasser(page, 0.5, cadence);
    expect(pendant.equals(await coeur()), `à ${cadence} images par seconde`).toBe(true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Accueil' }).click();
    await page.evaluate((p) => localStorage.setItem('pilastre.partie', JSON.stringify(p)), partie);
    await jouerOuReprendre(page);
  }
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

test.concurrent('après un clic sur un objet, Espace lâche un astre au lieu de redéclencher l’objet',
  avec(situation(QUATRE_ASTRES, { objets: { meteorite: 0, etoile: 1, onde: 3 } }), async (page, expect) => {
    await page.getByRole('button', { name: /^Onde/ }).click();
    await attendrePartie(page, (p) => p.objets.onde === 2);
    await page.waitForTimeout(1800);
    await page.keyboard.press('Space');
    const partie = await attendrePartie(page, (p) => p.bilan.lachers === 5);
    expect(partie.objets.onde).toBe(2);

    await page.getByRole('button', { name: /^Météorite/ }).click();
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await attendrePartie(page, (p) => p.bilan.lachers === 6);
  }));
