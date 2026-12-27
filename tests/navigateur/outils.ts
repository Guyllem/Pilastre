import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { afterAll, inject } from 'vitest';
import { pointDeChute } from '../../src/jeu/chute.ts';
import { LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import type { Palmares } from '../../src/jeu/palmares.ts';
import { lireSauvegarde, type SauvegardePartie } from '../../src/jeu/sauvegarde.ts';
import { Cadre } from '../../src/rendu/cadre.ts';

/** Le fichier livré, ouvert exactement comme par un double-clic. */
export const ADRESSE = pathToFileURL(resolve('Pilastre.html')).href;

/** Sans carte graphique, Chrome en simule une et s'essouffle : mieux vaut lui dire de dessiner sans elle. */
export const LANCEMENT = { channel: 'chrome', args: inject('sansCarteGraphique') ? ['--disable-gpu'] : [] };

interface Options {
  largeur?: number;
  hauteur?: number;
  /** Dossier de profil : le navigateur garde ses données d'une ouverture à l'autre. */
  profil?: string;
  /** Contenu de départ du stockage local, posé avant d'ouvrir le jeu. */
  donnees?: Record<string, unknown>;
  /** Fait défiler le temps du jeu environ vingt fois plus vite, sans rien changer à son code. */
  accelere?: boolean;
  /** Le temps du jeu n'avance que par `fairePasser`. */
  manuelle?: boolean;
  /** Écran tactile. */
  tactile?: boolean;
}

export interface Jeu {
  page: Page;
  contexte: BrowserContext;
  /** Erreurs et avertissements vus dans la console. */
  plaintes: string[];
  /** Adresses demandées par la page. */
  requetes: string[];
  fermer: () => Promise<void>;
}

/** Un seul Chrome par fichier de tests ; chaque test y a son contexte, donc ses propres données. */
let navigateur: Promise<Browser> | null = null;
afterAll(async () => {
  await (await navigateur)?.close();
});

/** Dossier pour un vrai profil de Chrome, dont les données survivent à la fermeture du navigateur. */
export const creerProfil = (): string => mkdtempSync(join(tmpdir(), 'pilastre-'));

export const effacerProfil = (profil: string): void => rmSync(profil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

export async function ouvrir({ largeur = 1280, hauteur = 720, profil, donnees, accelere = false, manuelle = false, tactile = false }: Options = {}): Promise<Jeu> {
  const viewport = { width: largeur, height: hauteur };
  const contexte = profil
    ? await chromium.launchPersistentContext(profil, { ...LANCEMENT, viewport })
    : await (await (navigateur ??= chromium.launch(LANCEMENT))).newContext({ viewport, hasTouch: tactile });
  const page = contexte.pages()[0] ?? (await contexte.newPage());
  if (donnees) await poserLesDonnees(page, donnees);
  await contexte.addInitScript(noterLesSauvegardes);
  if (accelere || manuelle) await contexte.addInitScript(tenirLHorloge, accelere);

  const jeu: Jeu = {
    page,
    contexte,
    plaintes: [],
    requetes: [],
    fermer: () => contexte.close(),
  };
  surveiller(jeu, jeu.page);
  await jeu.page.goto(ADRESSE);
  await jeu.page.waitForSelector('.menu .principal');
  return jeu;
}

/**
 * Remplit le stockage depuis un autre fichier du dossier, une fois celui-ci chargé : il est commun à tous.
 * Un script qui y toucherait dès la création de la page recevrait parfois de Chrome un stockage à part.
 */
async function poserLesDonnees(page: Page, donnees: Record<string, unknown>): Promise<void> {
  await page.goto(pathToFileURL(resolve('LICENSE')).href);
  await page.evaluate((entrees) => {
    for (const [cle, valeur] of Object.entries(entrees)) localStorage.setItem(cle, JSON.stringify(valeur));
  }, donnees);
}

/** Note tout ce que la page écrit d'inquiétant et tout ce qu'elle va chercher. */
export function surveiller(jeu: Pick<Jeu, 'plaintes' | 'requetes'>, page: Page): void {
  page.on('pageerror', (erreur) => jeu.plaintes.push(erreur.stack ?? erreur.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) jeu.plaintes.push(message.text());
  });
  page.on('request', (requete) => jeu.requetes.push(requete.url()));
}

/** Garde chaque sauvegarde de la partie, pour ne manquer aucun état passager. */
function noterLesSauvegardes(): void {
  const sauvegardes: string[] = [];
  Object.assign(window, { sauvegardes });
  const ecrire = Storage.prototype.setItem;
  Storage.prototype.setItem = function (cle, valeur) {
    if (cle === 'pilastre.partie') sauvegardes.push(valeur);
    ecrire.call(this, cle, valeur);
  };
}

/**
 * Retient les images que le jeu demande, et les joue à la demande. Accélérée, l'horloge en donne quatre
 * de 100 ms par image réelle : c'est le plus long écart que le jeu accepte d'un coup.
 */
function tenirLHorloge(accelere: boolean): void {
  const image = window.requestAnimationFrame.bind(window);
  let attente: FrameRequestCallback[] = [];
  let horloge = 0;
  const jouerDesImages = (nombre: number, pas: number) => {
    for (let i = 0; i < nombre; i++) {
      horloge += pas;
      const aFaire = attente;
      attente = [];
      for (const suite of aFaire) suite(horloge);
    }
  };
  window.requestAnimationFrame = (suite) => attente.push(suite);
  Object.assign(window, { jouerDesImages });
  const battre = () => {
    jouerDesImages(4, 100);
    image(battre);
  };
  if (accelere) image(battre);
}

/** Fait passer un temps de jeu exact, à une cadence donnée, quand l'horloge est manuelle. */
export async function fairePasser(page: Page, secondes: number, parSeconde = 60): Promise<void> {
  await page.evaluate(
    ([nombre, pas]) => (window as unknown as { jouerDesImages: (n: number, pas: number) => void }).jouerDesImages(nombre, pas),
    [Math.round(secondes * parSeconde), 1000 / parSeconde] as const,
  );
}

export async function lireStockage<T>(page: Page, cle: string): Promise<T | null> {
  return page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), cle);
}

/** Partie telle qu'elle est enregistrée à cet instant, vérifiée comme le fait le jeu. */
export async function lirePartie(page: Page): Promise<SauvegardePartie | null> {
  return lireSauvegarde(await lireStockage(page, 'pilastre.partie'));
}

const dejaLues = new WeakMap<Page, number>();

/**
 * Attend une sauvegarde qui remplit une condition, et la rend. Chaque appel reprend après celle que
 * le précédent a rendue : des attentes successives suivent donc le cours de la partie.
 */
export async function attendrePartie(page: Page, condition: (partie: SauvegardePartie) => boolean): Promise<SauvegardePartie> {
  const limite = Date.now() + 15_000;
  while (Date.now() < limite) {
    let lues = dejaLues.get(page) ?? 0;
    const toutes = await page.evaluate(() => (window as unknown as { sauvegardes: string[] }).sauvegardes);
    if (toutes.length < lues) lues = 0;
    for (const texte of toutes.slice(lues)) {
      dejaLues.set(page, ++lues);
      const partie = lireSauvegarde(JSON.parse(texte));
      if (partie && condition(partie)) return partie;
    }
    await page.waitForTimeout(50);
  }
  throw new Error('La partie n’a pas atteint l’état attendu en 15 secondes');
}

/** Vrai quand plus rien ne bouge dans la boîte et que le satellite est prêt. */
export const auRepos = (partie: SauvegardePartie): boolean =>
  partie.courant !== null && partie.onde === 0 && partie.astres.every((a) => Math.hypot(a.vx, a.vy) < 0.03);

export const lirePalmares = (page: Page): Promise<Palmares | null> => lireStockage<Palmares>(page, 'pilastre.palmares');

/** Note, à partir de maintenant, chaque message du bandeau. La fonction rendue donne la liste. */
export async function noterLesAnnonces(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const bandeau = document.querySelector('.bandeau')!;
    const annonces: string[] = [];
    new MutationObserver(() => annonces.push(bandeau.textContent!)).observe(bandeau, { childList: true });
    Object.assign(window, { annonces });
  });
  return () => page.evaluate(() => (window as unknown as { annonces: string[] }).annonces);
}

/** Correspondance entre le monde du jeu et l'écran, pour savoir où cliquer. */
export async function cadre(page: Page): Promise<Cadre> {
  const { x, y, width, height } = (await page.locator('.zone-jeu').boundingBox())!;
  return new Cadre({ x, y, largeur: width, hauteur: height });
}

/** Abscisse choisie par un joueur simulé : sur un jumeau si possible, sinon au plus bas. */
export function bonneAbscisse(partie: SauvegardePartie): number {
  const { rayon, niveau } = fiche(partie.courant ?? partie.suivant);
  const astres = partie.astres.map((a) => ({ ...a, rayon: fiche(a.niveau).rayon }));
  let meilleure = { x: LARGEUR / 2, note: -Infinity };
  for (let x = rayon; x <= LARGEUR - rayon; x += 0.25) {
    const { y, touche } = pointDeChute(astres, rayon, x);
    const voisin = astres.find((a) => a.id === touche)?.niveau;
    const note = y * 0.7 + (voisin === niveau ? 9 : voisin === niveau + 1 ? 2.5 : 0);
    if (note > meilleure.note) meilleure = { x, note };
  }
  return meilleure.x;
}

/** Vise et lâche à la souris. */
export async function lacherEn(page: Page, repere: Cadre, x: number): Promise<void> {
  const point = repere.versEcran(x, 2);
  await Promise.all([page.mouse.move(point.x, point.y), page.mouse.down(), page.mouse.up()]);
}

export async function jouerOuReprendre(page: Page): Promise<void> {
  await page.click('.menu .principal');
  const regles = page.getByRole('button', { name: 'C’est parti' });
  if (await regles.isVisible().catch(() => false)) await regles.click();
}
