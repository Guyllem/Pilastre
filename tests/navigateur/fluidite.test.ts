import { expect, test } from 'vitest';
import { jouerOuReprendre, lirePartie, ouvrir } from './outils.ts';
import { boitePleine } from './situations.ts';

/** Pour chaque image : temps écoulé depuis la précédente et temps de calcul (logique, physique, dessin), en millisecondes. */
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

/** Trois mesures, chacune sur une boîte pleine : les autres programmes du PC ne peuvent que ralentir, la meilleure est la plus juste. */
test('une boîte pleine et secouée reste fluide', async () => {
  const partie = { ...boitePleine(), objets: { meteorite: 3, etoile: 3, onde: 3 } };
  const mesures: number[] = [];
  for (let essai = 1; essai <= 3; essai++) {
    const jeu = await ouvrir({ largeur: 1920, hauteur: 950, donnees: { 'pilastre.regles-vues': true, 'pilastre.partie': partie } });
    const { page } = jeu;
    await jouerOuReprendre(page);
    await page.waitForTimeout(500);
    const nombre = (await lirePartie(page))!.astres.length;
    expect(nombre).toBeGreaterThan(18);
    await page.keyboard.press('3');
    const { calculs, ecarts } = await page.evaluate(mesurerLesImages, 2000);
    mesures.push(quantile(ecarts, 0.95));
    console.info(
      `essai ${essai}, ${nombre} astres : ${ecarts.length} images, écart p95 ${quantile(ecarts, 0.95).toFixed(1)} ms, calcul médian ${quantile(calculs, 0.5).toFixed(1)} ms, p95 ${quantile(calculs, 0.95).toFixed(1)} ms`,
    );
    expect(jeu.plaintes).toEqual([]);
    await jeu.fermer();
  }
  expect(Math.min(...mesures)).toBeLessThan(25);
});
