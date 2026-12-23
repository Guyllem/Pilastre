import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { afterAll } from 'vitest';
import { pointDeChute } from '../../src/jeu/chute.ts';
import { LARGEUR } from '../../src/jeu/constantes.ts';
import { fiche } from '../../src/jeu/niveaux.ts';
import type { Palmares } from '../../src/jeu/palmares.ts';
import { lireSauvegarde, type SauvegardePartie } from '../../src/jeu/sauvegarde.ts';
import { Cadre } from '../../src/rendu/cadre.ts';

/** Le fichier livré, ouvert exactement comme par un double-clic. */
export const ADRESSE = pathToFileURL(resolve('Pilastre.html')).href;

interface Options {
  largeur?: number;
  hauteur?: number;
  /** Dossier de profil : le navigateur garde ses données d'une ouverture à l'autre. */
  profil?: string;
  /** Contenu de départ du stockage local, posé une seule fois par contexte. */
  donnees?: Record<string, unknown>;
  /** Fait défiler le temps du jeu environ vingt fois plus vite, sans rien changer à son code. */
  accelere?: boolean;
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

export async function ouvrir({ largeur = 1280, hauteur = 720, profil, donnees, accelere = false }: Options = {}): Promise<Jeu> {
  const viewport = { width: largeur, height: hauteur };
  const contexte = profil
    ? await chromium.launchPersistentContext(profil, { channel: 'chrome', viewport })
    : await (await (navigateur ??= chromium.launch({ channel: 'chrome' }))).newContext({ viewport });
  if (donnees) {
    await contexte.addInitScript((entrees) => {
      if (localStorage.getItem('essai.pose')) return;
      localStorage.setItem('essai.pose', '1');
      for (const [cle, valeur] of Object.entries(entrees)) localStorage.setItem(cle, JSON.stringify(valeur));
    }, donnees);
  }
  if (accelere) await contexte.addInitScript(accelererLHorloge);

  const jeu: Jeu = {
    page: contexte.pages()[0] ?? (await contexte.newPage()),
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

/** Note tout ce que la page écrit d'inquiétant et tout ce qu'elle va chercher. */
export function surveiller(jeu: Pick<Jeu, 'plaintes' | 'requetes'>, page: Page): void {
  page.on('pageerror', (erreur) => jeu.plaintes.push(erreur.stack ?? erreur.message));
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) jeu.plaintes.push(message.text());
  });
  page.on('request', (requete) => jeu.requetes.push(requete.url()));
}

/** Donne quatre images de 100 ms par image réelle : c'est le plus long écart que le jeu accepte d'un coup. */
function accelererLHorloge(): void {
  const image = window.requestAnimationFrame.bind(window);
  let attente: FrameRequestCallback[] = [];
  let horloge = 0;
  window.requestAnimationFrame = (suite) => attente.push(suite);
  const battre = () => {
    for (let i = 0; i < 4; i++) {
      horloge += 100;
      const aFaire = attente;
      attente = [];
      for (const suite of aFaire) suite(horloge);
    }
    image(battre);
  };
  image(battre);
}

export async function lireStockage<T>(page: Page, cle: string): Promise<T | null> {
  return page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), cle);
}

/** Partie telle qu'elle est enregistrée à cet instant, vérifiée comme le fait le jeu. */
export async function lirePartie(page: Page): Promise<SauvegardePartie | null> {
  return lireSauvegarde(await lireStockage(page, 'pilastre.partie'));
}

/** Attend que la partie enregistrée remplisse une condition, et la rend. */
export async function attendrePartie(page: Page, condition: (partie: SauvegardePartie) => boolean): Promise<SauvegardePartie> {
  for (let essai = 0; essai < 240; essai++) {
    const partie = await lirePartie(page);
    if (partie && condition(partie)) return partie;
    await page.waitForTimeout(50);
  }
  throw new Error('La partie n’a pas atteint l’état attendu en 12 secondes');
}

/** Vrai quand plus rien ne bouge dans la boîte et que le satellite est prêt. */
export const auRepos = (partie: SauvegardePartie): boolean =>
  partie.courant !== null && partie.onde === 0 && partie.astres.every((a) => Math.hypot(a.vx, a.vy) < 0.03);

export const lirePalmares = (page: Page): Promise<Palmares | null> => lireStockage<Palmares>(page, 'pilastre.palmares');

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
