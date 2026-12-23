import { afterEach, expect, test } from 'vitest';
import { jouerOuReprendre, lirePartie, ouvrir, type Jeu } from './outils.ts';
import { boitePleine } from './situations.ts';

let jeu: Jeu;
afterEach(() => jeu.fermer());

/** Temps de calcul de chaque image (logique, physique et dessin), en millisecondes. */
function mesurerLesImages(duree: number): Promise<{ calculs: number[]; ecarts: number[] }> {
  return new Promise((fini) => {
    const calculs: number[] = [];
    const ecarts: number[] = [];
    const image = window.requestAnimationFrame.bind(window);
    let avant = performance.now();
    window.requestAnimationFrame = (suite) =>
      image((instant) => {
        const debut = performance.now();
        ecarts.push(debut - avant);
        avant = debut;
        suite(instant);
        calculs.push(performance.now() - debut);
      });
    setTimeout(() => {
      window.requestAnimationFrame = image;
      fini({ calculs: calculs.slice(5), ecarts: ecarts.slice(5) });
    }, duree);
  });
}

const quantile = (valeurs: readonly number[], q: number) => [...valeurs].sort((a, b) => a - b)[Math.floor(q * (valeurs.length - 1))]!;

/** Trois mesures, une par onde : les autres programmes du PC ne peuvent que ralentir, la meilleure est la plus juste. */
test('une boîte pleine et secouée reste fluide', async () => {
  const partie = { ...boitePleine(), objets: { meteorite: 3, etoile: 3, onde: 3 } };
  jeu = await ouvrir({ largeur: 1920, hauteur: 950, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': partie } });
  const { page } = jeu;
  await jouerOuReprendre(page);
  await page.waitForTimeout(500);
  expect((await lirePartie(page))!.astres.length).toBeGreaterThan(18);
  const mesures: number[] = [];
  for (let onde = 1; onde <= 3; onde++) {
    await page.keyboard.press('3');
    const { calculs, ecarts } = await page.evaluate(mesurerLesImages, 2000);
    mesures.push(quantile(calculs, 0.95));
    console.info(
      `onde ${onde} : ${calculs.length} images, calcul médian ${quantile(calculs, 0.5).toFixed(1)} ms, p95 ${quantile(calculs, 0.95).toFixed(1)} ms, écart p95 ${quantile(ecarts, 0.95).toFixed(1)} ms`,
    );
  }
  expect(Math.min(...mesures)).toBeLessThan(9);
  expect(jeu.plaintes).toEqual([]);
});
