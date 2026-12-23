import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DELAI_DEFAITE, HAUTEUR } from '../../src/jeu/constantes.ts';
import type { Evenement } from '../../src/jeu/evenements.ts';
import { fiche, type Niveau } from '../../src/jeu/niveaux.ts';
import type { Partie } from '../../src/jeu/partie.ts';
import { gravure } from '../../src/rendu/astres/gravures.ts';
import { mouvement } from '../../src/rendu/mouvement.ts';
import { ScenePartie } from '../../src/rendu/scene-partie.ts';
import { partieAvec } from './outils.ts';
import { FauxContexte, dessinNote, installerDesToiles, type FausseToile } from './toile.ts';

const ZONE = { x: 300, y: 10, largeur: 480, hauteur: 700 };
const ENSUITE = { x: 900, y: 80, largeur: 120, hauteur: 100 };
const auFond = (niveau: Niveau) => HAUTEUR - fiche(niveau).rayon;

let toiles: FausseToile[];
beforeEach(() => {
  toiles = installerDesToiles();
});
afterEach(() => {
  mouvement.reduit = false;
  vi.unstubAllGlobals();
});

function mettreEnScene(partie: Partie) {
  const { dessin, arrieres, corps } = dessinNote();
  const scene = new ScenePartie(dessin);
  scene.placer(ZONE, ENSUITE);
  scene.montrer(partie);
  const dessiner = () => {
    corps.length = arrieres.length = 0;
    const toile = new FauxContexte();
    scene.dessiner(toile.ctx);
    return toile;
  };
  /** Une image du jeu : la partie avance, la scène réagit, puis tout est dessiné. */
  const image = (dt = 1 / 60) => {
    partie.avancer(dt);
    scene.reagir(partie.prendreEvenements());
    scene.avancer(dt);
    return dessiner();
  };
  return { scene, arrieres, corps, dessiner, image };
}

const fusionEn = (x: number, y: number): Evenement =>
  ({ type: 'fusion', id: 90, parents: [91, 92], niveau: 7, x, y, points: 28, chaine: 1 });

describe('la scène d’une partie', () => {
  test('désigner une cible ne déplace ni les gouttes, ni les points gagnés', () => {
    const partie = partieAvec({ astres: [[6, 2, auFond(6)], [4, 7, auFond(4)]] });
    const { scene, dessiner } = mettreEnScene(partie);
    scene.reagir([fusionEn(5, 4)]);
    scene.avancer(0.2);
    const avant = dessiner();
    scene.visee = 'meteorite';
    scene.cible = 1;
    const pendant = dessiner();
    expect(avant.points('ellipse').length).toBeGreaterThan(10);
    expect(pendant.points('ellipse')).toEqual(avant.points('ellipse'));
    expect(pendant.points('fillText', 1)).toEqual(avant.points('fillText', 1));
  });

  test('la boîte est posée au pixel près, sans être étirée', () => {
    const { dessiner } = mettreEnScene(partieAvec());
    const pose = dessiner().traces.find(({ geste }) => geste === 'drawImage')!;
    expect(pose.args).toHaveLength(3);
    expect(pose.matrice.slice(0, 4)).toEqual([1, 0, 0, 1]);
    const [, x, y] = pose.args as [unknown, number, number];
    expect(pose.matrice[4] + x).toBeCloseTo(Math.round(pose.matrice[4] + x), 6);
    expect(pose.matrice[5] + y).toBeCloseTo(Math.round(pose.matrice[5] + y), 6);
  });

  test('si le processeur graphique redémarre, la boîte et les astres sont réimprimés', () => {
    const { dessiner } = mettreEnScene(partieAvec());
    dessiner();
    dessiner();
    const boites = toiles.length;
    toiles.at(-1)!.dispatchEvent(new Event('contextlost'));
    dessiner();
    expect(toiles).toHaveLength(boites + 1);

    const imprimer = vi.fn();
    const premiere = gravure('essai', 40, imprimer);
    expect(gravure('essai', 40, imprimer)).toBe(premiere);
    (premiere as unknown as FausseToile).dispatchEvent(new Event('contextlost'));
    expect(gravure('essai', 40, imprimer)).not.toBe(premiere);
    expect(imprimer).toHaveBeenCalledTimes(2);
  });

  test('l’astre suivant rejoint le satellite sans saut, à temps pour être lâché', () => {
    const partie = partieAvec({ courant: 5, suivant: 4, visee: 2 });
    const { corps, image, scene } = mettreEnScene(partie);
    const arrivee = scene.cadre.versEcran(2, -1.9);
    let ici = { x: ENSUITE.x + ENSUITE.largeur / 2, y: ENSUITE.y + ENSUITE.hauteur / 2 };
    const chemin = Math.hypot(ici.x - arrivee.x, ici.y - arrivee.y);
    partie.lacher();
    let images = 0;
    while (partie.courant === null || images < 4) {
      image();
      images++;
      const candidats = corps.filter(({ niveau }) => niveau === 4);
      const plusProche = candidats.sort((a, b) => Math.hypot(a.x - ici.x, a.y - ici.y) - Math.hypot(b.x - ici.x, b.y - ici.y))[0]!;
      expect(Math.hypot(plusProche.x - ici.x, plusProche.y - ici.y), `image ${images}`).toBeLessThan(chemin * 0.2);
      ici = plusProche;
    }
    expect(ici.x).toBeCloseTo(arrivee.x, 0);
    expect(ici.y).toBeCloseTo(arrivee.y, 0);
  });

  test('à la défaite, l’astre en vol regagne sa place sans saut', () => {
    const partie = partieAvec({ astres: [[6, 5, 0.6, { dehors: DELAI_DEFAITE - 0.1 }]], courant: null, suivant: 4, attente: 0.25, visee: 8 });
    const { corps, dessiner, image, scene } = mettreEnScene(partie);
    const place = { x: ENSUITE.x + ENSUITE.largeur / 2, y: ENSUITE.y + ENSUITE.hauteur / 2 };
    const satellite = scene.cadre.versEcran(8, -1.9);
    const chemin = Math.hypot(place.x - satellite.x, place.y - satellite.y);
    const lieu = () => corps.find(({ niveau }) => niveau === 4)!;
    dessiner();
    let avant = lieu();
    let plusLoin = 0;
    for (let i = 0; i < 90; i++) {
      image();
      const ici = lieu();
      expect(Math.hypot(ici.x - avant.x, ici.y - avant.y), `image ${i}`).toBeLessThan(chemin * 0.2);
      plusLoin = Math.max(plusLoin, Math.hypot(ici.x - place.x, ici.y - place.y));
      avant = ici;
    }
    expect(partie.finie).toBe(true);
    expect(plusLoin).toBeGreaterThan(chemin * 0.4);
    expect(Math.hypot(avant.x - place.x, avant.y - place.y)).toBeLessThan(1);
  });

  test('à la fusion, anneaux et flammes suivent les deux parents jusqu’à leur disparition', () => {
    const { rayon } = fiche(9);
    const partie = partieAvec({ astres: [[9, 3, auFond(9), { vx: 2 }], [9, 3.4 + 2 * rayon, auFond(9), { vx: -2 }]] });
    const { arrieres, corps, image } = mettreEnScene(partie);
    const lieux = (astres: typeof corps) => astres.filter(({ niveau }) => niveau === 9).map(({ x, y, rayon: r }) => [x, y, r]);
    let imagesDeFusion = 0;
    for (let i = 0; i < 40; i++) {
      image();
      expect(lieux(arrieres)).toEqual(lieux(corps));
      if (corps.some(({ niveau }) => niveau === 10) && lieux(corps).length === 2) imagesDeFusion++;
    }
    expect(imagesDeFusion).toBeGreaterThan(3);
    expect(lieux(corps)).toEqual([]);
  });

  test('un astre qui roule tourne aussi régulièrement qu’il avance, même à 144 images par seconde', () => {
    const { rayon } = fiche(5);
    const { corps, image } = mettreEnScene(partieAvec({ astres: [[5, 1.2, auFond(5), { vx: 6, va: 6 / rayon }]], courant: 1, suivant: 1 }));
    const angles: number[] = [];
    for (let i = 0; i < 60; i++) {
      image(1 / 144);
      angles.push(corps.find(({ niveau }) => niveau === 5)!.pose.angle);
    }
    const ecarts = angles.slice(1).map((angle, i) => angle - angles[i]!).slice(4);
    expect(Math.max(...ecarts) / Math.min(...ecarts)).toBeLessThan(1.3);
  });

  test('à la reprise, les visages sont déjà droits et ne tournent pas tous ensemble', () => {
    const partie = partieAvec({ astres: [[6, 3, auFond(6), { angle: 2.8 }], [7, 7, auFond(7), { angle: -1.4 }]] });
    const { corps, dessiner, image } = mettreEnScene(partie);
    dessiner();
    const departs = corps.filter(({ niveau }) => niveau >= 6).map(({ pose }) => pose.angle);
    for (const angle of departs) expect(Math.abs(angle)).toBeLessThan(0.2);
    for (let i = 0; i < 30; i++) image();
    corps.filter(({ niveau }) => niveau >= 6).forEach(({ pose }, i) => expect(pose.angle).toBeCloseTo(departs[i]!, 1));
  });

  test('tant que la partie est figée, l’effondrement et l’onde le sont aussi ; les autres effets s’achèvent', () => {
    const partie = partieAvec({ astres: [[6, 2, auFond(6)]] });
    for (const evenement of [
      { type: 'supernova', parents: [91, 92], x: 5, y: 6, points: 1000 },
      { type: 'onde' },
    ] as const) {
      const { scene, dessiner } = mettreEnScene(partie);
      const vide = dessiner().traces.length;
      scene.reagir([evenement]);
      scene.avancer(0.2);
      for (let i = 0; i < 180; i++) scene.avancer(1 / 60, 0);
      expect(dessiner().traces.length, `${evenement.type}, partie figée`).toBeGreaterThan(vide + 5);
      for (let i = 0; i < 180; i++) scene.avancer(1 / 60);
      expect(Math.abs(dessiner().traces.length - vide), `${evenement.type}, partie reprise`).toBeLessThan(5);
    }
    const { scene, dessiner } = mettreEnScene(partie);
    const vide = dessiner().traces.length;
    scene.reagir([fusionEn(5, 4)]);
    scene.lancerMeteorite(partie.astres[0]!);
    scene.avancer(0.05, 0);
    expect(dessiner().traces.length).toBeGreaterThan(vide + 20);
    for (let i = 0; i < 180; i++) scene.avancer(1 / 60, 0);
    expect(Math.abs(dessiner().traces.length - vide), 'fusion et météorite, partie figée').toBeLessThan(5);
  });

  test('réduire les animations en pleine partie s’applique aux astres déjà posés et à la météorite', () => {
    const partie = partieAvec({ astres: [[6, 5, auFond(6)]] });
    const { scene, dessiner } = mettreEnScene(partie);
    mouvement.reduit = true;
    scene.reagir([
      { type: 'impact', id: 1, autre: null, niveau: 6, force: 1, x: 5, y: HAUTEUR },
      { type: 'meteorite', id: 2, niveau: 4, x: 7, y: 11 },
    ]);
    scene.avancer(1 / 60);
    const toile = dessiner();
    expect(toile.points('ellipse')).toEqual([]);
  });
});
