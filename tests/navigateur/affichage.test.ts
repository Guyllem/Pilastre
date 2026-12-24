import type { Page } from 'playwright';
import { test } from 'vitest';
import { HAUTEUR, Y_LACHER } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { cadre, jouerOuReprendre, ouvrir } from './outils.ts';
import { auBordDeLaDefaite, boitePleine, situation } from './situations.ts';

const PANNEAUX = ['.panneau-score', '.fusions', '.zone-jeu', '.ensuite', '.panneau-objets', '.pause'];

/** Éléments visibles qui sortent de la fenêtre, et textes coupés par leur propre boîte. */
function debordements(selecteur: string): string[] {
  const nom = (e: Element) => `${e.tagName.toLowerCase()}.${e.className} « ${(e.textContent ?? '').trim().slice(0, 24)} »`;
  const problemes: string[] = [];
  for (const e of document.querySelectorAll(`${selecteur}, ${selecteur} *`)) {
    if (e.closest('svg, .vignette, .bandeau:not(.visible)') || getComputedStyle(e).clipPath !== 'none') continue;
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

/** Défauts de l'ordre des fusions : astre trop petit, voisins qui se recouvrent, nom perdu pour un lecteur d'écran. */
function defautsDesFusions(): string[] {
  const lignes = [...document.querySelectorAll<HTMLElement>('.fusions li')];
  const disques = lignes.map((ligne) => ligne.querySelector('.vignette')!.getBoundingClientRect());
  return lignes.flatMap((ligne, i) => {
    const problemes: string[] = [];
    const [ici, suivant] = [disques[i]!, disques[i + 1]];
    if (ici.width < 15) problemes.push(`trop petit : ${ligne.textContent} (${ici.width.toFixed(1)} px)`);
    if (getComputedStyle(ligne.querySelector('.fusions-nom')!).display === 'none') problemes.push(`nom perdu : ${ligne.textContent}`);
    if (suivant) {
      const distance = Math.hypot(suivant.x + suivant.width / 2 - ici.x - ici.width / 2, suivant.y + suivant.height / 2 - ici.y - ici.height / 2);
      if (distance < (ici.width + suivant.width) / 2 - 0.5) problemes.push(`recouvert : ${ligne.textContent}`);
    }
    return problemes;
  });
}

const TAILLES = [
  [2560, 1300], [1920, 950], [1080, 920], [991, 900], [1000, 800], [840, 740], [1366, 640], [1024, 700], [900, 560], [960, 410], [800, 480],
  [640, 480], [500, 500], [700, 900], [420, 800], [360, 640],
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
  ['accueil sans stockage', '.accueil', async (page: Page) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('refusé', 'QuotaExceededError');
      };
    });
    await page.reload();
    await page.waitForSelector('.accueil-alerte:not([hidden])');
  }],
  ['règles', 'dialog', ouvrirDialogue('Règles')],
  ['réglages', 'dialog', ouvrirDialogue('Réglages')],
  ['scores', '.scores', ouvrirDialogue('Scores')],
  ['partie', '.partie', jouerOuReprendre],
  ['visée', '.partie', async (page: Page) => {
    await jouerOuReprendre(page);
    await page.keyboard.press('2');
    await page.waitForSelector('.consigne:not([hidden])');
  }],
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
      expect(await page.evaluate(defautsDesFusions), `ordre des fusions en ${largeur} × ${hauteur}`).toEqual([]);
      expect((await cadre(page)).echelle, `taille de la boîte en ${largeur} × ${hauteur}`).toBeGreaterThan(16);
    }
  }
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

test.concurrent('d’un palier au suivant, les boutons d’objets ne bougent pas', async ({ expect }) => {
  const pleins = { meteorite: 3, etoile: 3, onde: 3 };
  const cas = [
    { score: 0, palier: 0, tour: 1, libelle: 'Prochaine étoile à 250 points' },
    { score: 2995, palier: 5, tour: 2, libelle: 'Prochaine onde à 3 000 points' },
    { score: 3000, palier: 6, tour: 0, libelle: 'Prochaine météorite à 3 850 points' },
    { score: 104_000, palier: 43, tour: 0, libelle: 'Prochaine météorite à 105 600 points' },
    { score: 3000, palier: 6, tour: 0, objets: pleins, libelle: 'Réserves pleines' },
  ];
  const hauteurs = new Map<string, number[]>();
  for (const { libelle, ...reste } of cas) {
    const partie = { ...boitePleine(), objets: { meteorite: 1, etoile: 1, onde: 1 }, ...reste };
    const jeu = await ouvrir({ donnees: { ...DONNEES, 'pilastre.partie': partie } });
    await jouerOuReprendre(jeu.page);
    expect((await jeu.page.locator('.palier-texte').innerText()).replace(/\s/g, ' ')).toBe(libelle);
    for (const [largeur, hauteur] of TAILLES) {
      await jeu.page.setViewportSize({ width: largeur, height: hauteur });
      const { y } = (await jeu.page.locator('.objets').boundingBox())!;
      const cle = `${largeur} × ${hauteur}`;
      hauteurs.set(cle, [...(hauteurs.get(cle) ?? []), Math.round(y)]);
    }
    await jeu.fermer();
  }
  for (const [cle, mesures] of hauteurs) expect(new Set(mesures).size, `${cle} : ${mesures}`).toBe(1);
});

test.concurrent('une annonce ne cache ni l’astre prêt à tomber, ni le suivant, ni la pause', async ({ expect }) => {
  const partie = situation([[1, 4.9, HAUTEUR - 0.38], [1, 5.64, HAUTEUR - 0.38]], { score: 1049, palier: 2, tour: 2, courant: 5, visee: 5 });
  for (const [largeur, hauteur] of [
    [1280, 720], [1093, 512], [900, 560], [853, 480], [911, 427], [960, 410], [640, 480], [960, 950], [500, 500], [420, 800], [360, 640],
  ] as const) {
    const jeu = await ouvrir({ largeur, hauteur, donnees: { ...DONNEES, 'pilastre.partie': partie } });
    const { page } = jeu;
    await jouerOuReprendre(page);
    const bandeau = page.locator('.bandeau.visible');
    await bandeau.waitFor();
    expect(await bandeau.innerText()).toBe('Tu gagnes une onde gravitationnelle');
    await page.waitForTimeout(350);
    const { x, y, width, height } = (await bandeau.boundingBox())!;
    const repere = await cadre(page);
    const astre = repere.versEcran(5, Y_LACHER);
    const dehors = Math.hypot(Math.max(x - astre.x, 0, astre.x - x - width), Math.max(y - astre.y, 0, astre.y - y - height));
    expect(dehors, `${largeur} × ${hauteur}`).toBeGreaterThan(fiche(5).rayon * repere.echelle);
    expect(await page.evaluate(chevauchements, ['.bandeau', '.ensuite', '.pause']), `${largeur} × ${hauteur}`).toEqual([]);
    expect(await page.evaluate(debordements, '.partie'), `${largeur} × ${hauteur}`).toEqual([]);
    await jeu.fermer();
  }
});

test.concurrent('la touche de chaque objet s’affiche sur son bouton, même dans une colonne étroite', async ({ expect }) => {
  const jeu = await ouvrir({ donnees: DONNEES });
  await jouerOuReprendre(jeu.page);
  for (const [largeur, hauteur] of [[1920, 950], [1366, 640], [1024, 700], [900, 560], [840, 740], [800, 480], [640, 480]] as const) {
    await jeu.page.setViewportSize({ width: largeur, height: hauteur });
    const visibles = await jeu.page.locator('.objet kbd').evaluateAll((touches) => touches.map((t) => t.getBoundingClientRect().width > 0));
    expect(visibles, `${largeur} × ${hauteur}`).toEqual([true, true, true]);
  }
  await jeu.fermer();
});

test.concurrent('une partie neuve n’éclaire aucun astre dans l’ordre des fusions', async ({ expect }) => {
  const jeu = await ouvrir({ donnees: { ...DONNEES, 'pilastre.partie': auBordDeLaDefaite({ score: 12480 }) } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  expect(await page.locator('.fusions .plus-grand').innerText()).toBe('Jupiter');
  await page.waitForSelector('.fin:not([hidden])');
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Rejouer' }).click();
  await page.locator('.fin').waitFor({ state: 'hidden' });
  expect(await page.locator('.fusions .atteint, .fusions .plus-grand').count()).toBe(0);
  await jeu.fermer();
});

test.concurrent('l’écran de fin dit pourquoi la partie s’arrête, et garde ses couleurs quand le record tombe', async ({ expect }) => {
  const apparences: unknown[] = [];
  for (const record of [99_999, 1]) {
    const meilleures = [{ ...DONNEES['pilastre.palmares'].meilleures[0]!, score: record }];
    const jeu = await ouvrir({
      donnees: { ...DONNEES, 'pilastre.palmares': { ...DONNEES['pilastre.palmares'], meilleures }, 'pilastre.partie': auBordDeLaDefaite({ score: 480 }) },
    });
    await jouerOuReprendre(jeu.page);
    const fin = jeu.page.locator('.fin:not([hidden])');
    await fin.waitFor();
    expect(await fin.innerText()).toContain('Un astre a touché le grattoir pendant 2\u00a0secondes');
    expect(await fin.locator('h2').innerText()).toBe(record === 1 ? 'Nouveau record' : 'La boîte déborde');
    apparences.push(await fin.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).marginTop]));
    await jeu.fermer();
  }
  expect(apparences[1]).toEqual(apparences[0]);
});

test.concurrent('scores : des parties jouées sans un point ne laissent pas un tableau vide', async ({ expect }) => {
  const palmares = { meilleures: [], stats: { ...DONNEES['pilastre.palmares'].stats, parties: 1, points: 0 } };
  const jeu = await ouvrir({ donnees: { ...DONNEES, 'pilastre.palmares': palmares } });
  await jeu.page.getByRole('button', { name: 'Scores' }).click();
  expect(await jeu.page.locator('.scores').innerText()).toContain('Aucune partie n’a encore marqué de point');
  expect(await jeu.page.locator('.scores table').count()).toBe(0);
  await jeu.fermer();
});

test.concurrent('scores : des statistiques abîmées ne cachent pas les meilleures parties', async ({ expect }) => {
  const { meilleures } = DONNEES['pilastre.palmares'];
  const jeu = await ouvrir({ donnees: { ...DONNEES, 'pilastre.palmares': { meilleures, stats: 'abîmées' } } });
  await jeu.page.getByRole('button', { name: 'Scores' }).click();
  expect(await jeu.page.locator('.scores tbody tr').count()).toBe(meilleures.length);
  expect(jeu.plaintes).toEqual([]);
  await jeu.fermer();
});

test.concurrent('fin de partie : les trois actions restent sur une ligne, et les flèches les parcourent', async ({ expect }) => {
  const jeu = await ouvrir({ donnees: { ...DONNEES, 'pilastre.partie': auBordDeLaDefaite({ score: 12480 }) } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  await page.waitForSelector('.fin:not([hidden])');
  const actions = page.locator('.fin .dialogue-actions button');
  for (const [largeur, hauteur] of TAILLES) {
    await page.setViewportSize({ width: largeur, height: hauteur });
    const lignes = await actions.evaluateAll((boutons) => boutons.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(new Set(lignes).size, `${largeur} × ${hauteur}`).toBe(1);
  }
  const ici = () => page.evaluate(() => document.activeElement?.textContent);
  expect(await ici()).toBe('Rejouer');
  await page.keyboard.press('ArrowRight');
  expect(await ici()).toBe('Scores');
  await page.keyboard.press('ArrowDown');
  expect(await ici()).toBe('Accueil');
  await page.keyboard.press('ArrowLeft');
  expect(await ici()).toBe('Scores');
  await jeu.fermer();
});

test.concurrent('règles : tout tient en 1280 × 720 ; sinon un repère annonce la suite, puis s’efface en bas', async ({ expect }) => {
  const jeu = await ouvrir({ largeur: 1280, hauteur: 720, donnees: DONNEES });
  const { page } = jeu;
  await page.getByRole('button', { name: 'Règles' }).click();
  const dialogue = page.locator('dialog');
  expect(await dialogue.evaluate((d) => d.scrollHeight - d.clientHeight)).toBeLessThanOrEqual(0);
  expect(await page.locator('.dialogue-suite').isVisible()).toBe(false);

  await page.setViewportSize({ width: 420, height: 800 });
  await expect.poll(() => page.locator('.dialogue-suite').isVisible()).toBe(true);
  await dialogue.evaluate((d) => d.scrollTo(0, d.scrollHeight));
  await expect.poll(() => page.locator('.dialogue-suite').isVisible()).toBe(false);
  await jeu.fermer();
});
