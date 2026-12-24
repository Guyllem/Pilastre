import type { Page } from 'playwright';
import { afterEach, expect, test } from 'vitest';
import { HAUTEUR, LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import { partieAvec, pileTropHaute } from '../unitaires/outils.ts';
import { ADRESSE, attendrePartie, jouerOuReprendre, lirePartie, ouvrir, type Jeu } from './outils.ts';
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

const cacher = (page: Page, cachee: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, cachee);

test('la fenêtre cachée se tait, puis le son revient avec elle', async () => {
  const page = await ouvrirAvecSonde({ musique: 1, effets: 0.8, animationsReduites: null });
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  await cacher(page, true);
  await expect.poll(() => etat(page)).toBe('suspended');
  await cacher(page, false);
  await expect.poll(() => etat(page)).toBe('running');
  expect(await ecouter(page, 2500)).toBeGreaterThan(0.002);
});

/** Ouvre la pause au clavier, environ un tiers de seconde après le début d'une onde. */
async function pauseEnPleineOnde(page: Page): Promise<void> {
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  await page.waitForTimeout(900);
  await page.keyboard.press('3');
  await page.waitForTimeout(350);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  expect((await lirePartie(page))!.onde).toBeGreaterThan(0.8);
  await page.waitForTimeout(150);
}

const MUET = 0.0005;
const GRONDEMENT = 0.15;

test('une pause en pleine onde fige aussi le son ; à la reprise, l’image et le bruit finissent ensemble', async () => {
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
  await pauseEnPleineOnde(page);
  expect(await ecouter(page, 800)).toBeLessThan(MUET);
  await page.keyboard.press('Escape');
  expect(await ecouter(page, 900)).toBeGreaterThan(GRONDEMENT);
  await page.waitForTimeout(1500);
  expect(await ecouter(page, 500)).toBeLessThan(0.02);
});

test('une onde gronde même si l’horloge du son dépasse son départ pendant qu’elle se prépare', async () => {
  const troisOndes = situation(QUATRE_ASTRES, { objets: { meteorite: 1, etoile: 1, onde: 3 } });
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, troisOndes);
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  await page.waitForTimeout(700);
  for (const rang of [1, 2, 3]) {
    await page.evaluate((attendreA) => {
      const poser = AudioParam.prototype.setValueCurveAtTime;
      let posees = 0;
      AudioParam.prototype.setValueCurveAtTime = function (...courbe) {
        const param = poser.apply(this, courbe);
        if (++posees < attendreA) return param;
        AudioParam.prototype.setValueCurveAtTime = poser;
        const contexte = (window as unknown as { sonde: Sonde }).sonde.contexte!;
        const reveil = contexte.currentTime + 0.05;
        while (contexte.currentTime < reveil);
        return param;
      };
    }, rang);
    await page.keyboard.press('3');
    expect(await ecouter(page, 1200), `retard après la courbe ${rang}`).toBeGreaterThan(GRONDEMENT);
    await page.waitForTimeout(700);
  }
});

test('dans la pause, ni un geste ni un autre onglet ne réveillent le bruit figé', async () => {
  const page = await ouvrirAvecSonde({ musique: 0.6, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
  await pauseEnPleineOnde(page);
  const silence = async (geste: string) => expect(await ecouter(page, 500), geste).toBeLessThan(MUET);
  await silence('sans rien faire');
  await page.keyboard.press('Tab');
  await silence('après Tab');
  await page.mouse.click(8, 8);
  await silence('après un clic à côté');
  await cacher(page, true);
  await page.waitForTimeout(100);
  await cacher(page, false);
  await silence('au retour d’un autre onglet');
  await page.keyboard.press('Escape');
  expect(await ecouter(page, 900)).toBeGreaterThan(GRONDEMENT);
});

test('mettre en pause pendant une visée ne laisse aucun bruit à la reprise', async () => {
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  await page.waitForTimeout(900);
  await page.keyboard.press('1');
  await page.waitForTimeout(900);
  await page.keyboard.press('p');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  expect(await ecouter(page, 600)).toBeLessThan(MUET);
});

test('partir de la pause vers un autre écran rend la musique, pas la fin du bruit', async () => {
  for (const [bouton, musique] of [['Réglages', 1], ['Règles', 0], ['Accueil', 0]] as const) {
    const page = await ouvrirAvecSonde({ musique, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
    await pauseEnPleineOnde(page);
    await page.getByRole('dialog', { name: 'Pause' }).getByRole('button', { name: bouton }).click();
    await expect.poll(() => etat(page), { message: bouton }).toBe('running');
    await page.waitForTimeout(400);
    if (musique) expect(await ecouter(page, 2500), bouton).toBeGreaterThan(0.002);
    else expect(await ecouter(page, 900), bouton).toBeLessThan(0.02);
    expect(jeu.plaintes).toEqual([]);
    if (bouton !== 'Accueil') await jeu.fermer();
  }
});

test('« Recommencer » garde le bruit figé le temps de la question, et ne le rend que si l’on garde sa partie', async () => {
  for (const [reponse, attendu] of [['Garder ma partie', true], ['Nouvelle partie', false]] as const) {
    const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
    await pauseEnPleineOnde(page);
    await page.getByRole('button', { name: 'Recommencer' }).click();
    const question = page.getByRole('dialog', { name: 'Commencer une nouvelle partie ?' });
    await question.waitFor();
    expect(await ecouter(page, 600), 'pendant la question').toBeLessThan(MUET);
    await question.getByRole('button', { name: reponse }).click();
    if (!attendu) {
      await expect.poll(() => etat(page), { message: reponse }).toBe('running');
      await page.waitForTimeout(300);
    }
    const crete = await ecouter(page, 900);
    if (attendu) expect(crete, reponse).toBeGreaterThan(GRONDEMENT);
    else expect(crete, reponse).toBeLessThan(0.02);
    expect(jeu.plaintes).toEqual([]);
    if (attendu) await jeu.fermer();
  }
});

test('la fenêtre qui cède la main se tait, jusqu’à ce qu’on y revienne', async () => {
  const page = await ouvrirAvecSonde({ musique: 0.6, effets: 1, animationsReduites: null }, situation(QUATRE_ASTRES));
  await jouerOuReprendre(page);
  await expect.poll(() => etat(page)).toBe('running');
  await page.evaluate(() => localStorage.setItem('pilastre.main', '"une autre fenêtre"'));
  const dialogue = page.getByRole('dialog', { name: 'La partie continue ailleurs' });
  await dialogue.waitFor();
  await expect.poll(() => etat(page)).toBe('suspended');
  await dialogue.getByRole('button', { name: 'Accueil' }).click();
  await expect.poll(() => etat(page)).toBe('running');
});

test('une pause pendant l’éclat d’une supernova fige aussi l’explosion', async () => {
  const r = fiche(11).rayon;
  const appui = HAUTEUR - r - Math.sqrt((2 * r) ** 2 - (LARGEUR - 2 * r) ** 2);
  const deuxSoleils = situation([[11, r, HAUTEUR - r], [11, LARGEUR - r, appui]]);
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, deuxSoleils);
  await jouerOuReprendre(page);
  await attendrePartie(page, (p) => p.score >= 1000);
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  await page.waitForTimeout(150);
  expect(await ecouter(page, 600)).toBeLessThan(MUET);
  await page.keyboard.press('Escape');
  expect(await ecouter(page, 600)).toBeGreaterThan(0.1);
});

test('le pouls du danger s’éteint pendant la pause, et reprend après', async () => {
  const partie = partieAvec(pileTropHaute()).exporter();
  const page = await ouvrirAvecSonde({ musique: 0, effets: 1, animationsReduites: null }, partie);
  await jouerOuReprendre(page);
  await page.waitForTimeout(1300);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Pause' }).waitFor();
  expect(Math.max(...(await lirePartie(page))!.astres.map(({ dehors }) => dehors))).toBeGreaterThan(0.8);
  await page.waitForTimeout(150);
  expect(await ecouter(page, 1500)).toBeLessThan(MUET);
  await page.keyboard.press('Escape');
  expect(await ecouter(page, 500)).toBeGreaterThan(0.002);
});
