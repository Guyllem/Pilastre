import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Hasard } from '../../src/jeu/hasard.ts';
import { TOUS_LES_NIVEAUX, type Niveau } from '../../src/jeu/niveaux.ts';
import type { EffetSonore, MoteurSon } from '../../src/son/contrat.ts';
import {
  GAMMES,
  SECTIONS,
  frequence,
  frotte,
  hauteur,
  type Accord,
  type Gamme,
  type NomSection,
} from '../../src/son/harmonie.ts';
import { creerLimiteurImpacts, type ImpactAdmis } from '../../src/son/impacts.ts';
import { battement, creerEffacement, gainPerceptif, lisserTension, voile } from '../../src/son/dynamique.ts';
import { creerMoteurSon } from '../../src/son/moteur.ts';
import { creerMusique } from '../../src/son/musique.ts';
import type { Instrument, Note } from '../../src/son/note.ts';
import { creerCompositeur, type Mesure } from '../../src/son/partition.ts';
import { creerPouls } from '../../src/son/pouls.ts';
import {
  composerAnnulation,
  composerChoix,
  composerEtoile,
  composerFin,
  composerFusion,
  composerObjetGagne,
  composerRecord,
  composerRefus,
  composerSupernova,
  type Harmonie,
} from '../../src/son/recettes.ts';
import { SALLES, calculerReponse } from '../../src/son/reverberation.ts';
import { creerPioche } from '../../src/son/tirages.ts';

const NOMS_SECTIONS = Object.keys(SECTIONS) as NomSection[];
const TOUTES_LES_GAMMES: readonly Gamme[] = Object.values(GAMMES);
const TOUS_LES_ACCORDS: readonly Accord[] = NOMS_SECTIONS.flatMap((nom) => SECTIONS[nom]);

/** Écart de `haut` au-dessus de `bas`, ramené dans une octave. */
function ecart(haut: number, bas: number): number {
  return (((haut - bas) % 12) + 12) % 12;
}

/** Règle d'oreille, réécrite ici exprès : une note un demi-ton au-dessus d'une note d'accord grince. */
function grince(note: number, accord: Accord): boolean {
  return [accord.basse, ...accord.voix].some((voix) => ecart(note, voix) === 1);
}

describe('harmonie', () => {
  it('compte au moins deux sections différentes, plus une respiration', () => {
    expect(NOMS_SECTIONS.length).toBeGreaterThanOrEqual(3);
    const grilles = NOMS_SECTIONS.map((nom) => SECTIONS[nom].map((accord) => accord.voix.join()).join('|'));
    expect(new Set(grilles).size).toBe(grilles.length);
  });

  it("ne fait sonner dans chaque accord que les notes qu'annonce son nom", () => {
    const NOTES: Record<string, number> = { Do: 0, 'Ré♭': 1, Ré: 2, 'Mi♭': 3, Mi: 4, Fa: 5, Sol: 7, 'La♭': 8, La: 9, 'Si♭': 10 };
    const QUALITES: Record<string, readonly number[]> = {
      '': [0, 2, 4, 7],
      '6/9': [0, 2, 4, 7, 9],
      maj7: [0, 4, 7, 11],
      maj9: [0, 2, 4, 7, 11],
      m7: [0, 3, 7, 10],
      m9: [0, 2, 3, 7, 10],
      '9sus4': [0, 2, 5, 7, 10],
    };
    for (const { nom, basse, voix } of TOUS_LES_ACCORDS) {
      const [, fondamentale, qualite, renversement] = /^(\S+?)(?: (\S+?))?(?:\/([A-Z]\S*))?$/.exec(nom)!;
      const racine = NOTES[fondamentale!]!;
      const attendues = QUALITES[qualite ?? '']!.map((intervalle) => (racine + intervalle) % 12);
      expect(basse % 12, nom).toBe(renversement ? NOTES[renversement] : racine);
      for (const note of voix) expect(attendues, `${nom} : ${note}`).toContain(note % 12);
    }
  });

  it('ne superpose jamais deux voix à la seconde ou à la neuvième mineure', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      const notes = [accord.basse, ...accord.voix];
      for (const [i, bas] of notes.entries()) {
        for (const haut of notes.slice(i + 1)) {
          expect(haut, `${accord.nom} : voix dans l'ordre`).toBeGreaterThan(bas);
          expect(ecart(haut, bas), `${accord.nom} : ${bas} et ${haut}`).not.toBe(1);
        }
      }
    }
  });

  it('donne à chaque accord une gamme sans aucune note qui grince', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      for (const classe of accord.gamme) {
        expect(grince(classe, accord), `${accord.nom} : ${classe}`).toBe(false);
      }
    }
  });

  it("n'emploie que des gammes sans demi-ton : deux notes quelconques sonnent ensemble", () => {
    for (const gamme of TOUTES_LES_GAMMES) {
      for (const a of gamme) for (const b of gamme) expect([1, 11]).not.toContain(ecart(a, b));
    }
  });

  it("conduit les voix : quatre demi-tons au plus d'un accord au suivant, reprises comprises", () => {
    for (const nom of NOMS_SECTIONS) {
      const grille = SECTIONS[nom];
      const suites = NOMS_SECTIONS.filter((suivante) => suivante !== nom || nom !== 'souffle');
      const enchainements = [
        ...grille.slice(1).map((accord, i) => [grille[i]!, accord] as const),
        ...suites.map((suivante) => [grille.at(-1)!, SECTIONS[suivante][0]!] as const),
      ];
      for (const [avant, apres] of enchainements) {
        const pas = apres.voix.map((voix, i) => Math.abs(voix - avant.voix[i]!));
        expect(Math.max(...pas), `${avant.nom} vers ${apres.nom}`).toBeLessThanOrEqual(4);
      }
    }
  });

  it('garde la basse audible sur de petits haut-parleurs, sans jamais ronfler', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      expect(frequence(accord.basse), accord.nom).toBeGreaterThan(95);
      expect(frequence(accord.basse), accord.nom).toBeLessThan(180);
    }
  });

  it('fait monter les degrés, même quand la gamme change en route', () => {
    for (const avant of TOUTES_LES_GAMMES) {
      for (const apres of TOUTES_LES_GAMMES) {
        for (let degre = -5; degre < 15; degre++) {
          expect(hauteur(apres, degre + 1)).toBeGreaterThan(hauteur(avant, degre));
        }
      }
    }
  });

  it('place le degré 0 sur le do central et compte cinq degrés par octave', () => {
    for (const gamme of TOUTES_LES_GAMMES) {
      expect(hauteur(gamme, 0)).toBe(60);
      expect(hauteur(gamme, 5)).toBe(72);
      expect(hauteur(gamme, -5)).toBe(48);
    }
  });

  it('accorde le la à 440 Hz', () => {
    expect(frequence(69)).toBeCloseTo(440, 6);
    expect(frequence(57)).toBeCloseTo(220, 6);
  });

  it('reconnaît une note qui grince sur un accord, à toutes les octaves', () => {
    const faMaj9 = SECTIONS.berceuse[0]!;
    expect(frotte(65, faMaj9)).toBe(true);
    expect(frotte(89, faMaj9)).toBe(true);
    expect(frotte(67, faMaj9)).toBe(false);
    expect(frotte(48, faMaj9)).toBe(false);
  });
});

/** Les instruments qui portent une mélodie, par opposition à la basse, à la nappe et au bercement. */
const CHANTEURS: readonly Instrument[] = ['vibraphone', 'celesta', 'ondes'];

/** Ceux qui posent l'accord lui-même. */
const ACCOMPAGNATEURS: readonly Instrument[] = ['orgue', 'feutre'];

function composer(graine: number, mesures: number): Mesure[] {
  const compositeur = creerCompositeur(new Hasard(graine));
  return Array.from({ length: mesures }, () => compositeur.mesureSuivante());
}

describe('pioche', () => {
  it('sort chaque élément une fois par tour, sans jamais se répéter aussitôt', () => {
    const piocher = creerPioche(new Hasard(1), ['a', 'b', 'c']);
    const tirages = Array.from({ length: 300 }, piocher);
    for (let i = 0; i < tirages.length; i += 3) {
      expect(tirages.slice(i, i + 3).toSorted()).toEqual(['a', 'b', 'c']);
    }
    for (const [i, tirage] of tirages.slice(1).entries()) expect(tirage).not.toBe(tirages[i]);
  });
});

describe('partition', () => {
  const GRAINES = [1, 2, 3, 4, 5, 6];
  const PIECES = GRAINES.map((graine) => composer(graine, 400));

  it("n'écrit que des notes qui s'accordent avec l'accord de leur mesure", () => {
    for (const { accord, notes } of PIECES.flat()) {
      const classes = [accord.basse, ...accord.voix].map((voix) => voix % 12);
      for (const { instrument, hauteur: note } of notes) {
        if (instrument === 'contrebasse') expect(classes, accord.nom).toContain(note % 12);
        else if (ACCOMPAGNATEURS.includes(instrument)) expect(accord.voix, accord.nom).toContain(note);
        else expect(grince(note, accord), `${instrument} ${note} sur ${accord.nom}`).toBe(false);
      }
    }
  });

  it("étouffe à la barre de mesure une note qui grincerait sur l'accord suivant", () => {
    for (const piece of PIECES) {
      for (const [i, mesure] of piece.slice(0, -1).entries()) {
        const suivant = piece[i + 1]!.accord;
        for (const note of mesure.notes) {
          if (note.instrument === 'orgue' || note.instrument === 'contrebasse') continue;
          if (note.instant + note.duree <= mesure.duree + 0.05) continue;
          expect(grince(note.hauteur, suivant), `${note.hauteur} tenu sur ${suivant.nom}`).toBe(false);
        }
      }
    }
  });

  it('laisse beaucoup de silences à la mélodie', () => {
    for (const piece of PIECES) {
      const chants = piece.map((mesure) => mesure.notes.filter((n) => CHANTEURS.includes(n.instrument)).length);
      expect(chants.filter((nombre) => nombre === 0).length / piece.length).toBeGreaterThan(0.3);
      expect(chants.reduce((somme, nombre) => somme + nombre, 0) / piece.length).toBeLessThan(2);
      expect(chants.reduce((somme, nombre) => somme + nombre, 0) / piece.length).toBeGreaterThan(0.8);
    }
  });

  it('respire : au moins trois mesures presque vides de suite toutes les vingt-deux mesures', () => {
    for (const piece of PIECES) {
      let depuis = 0;
      let calmes = 0;
      for (const mesure of piece) {
        const attaques = mesure.notes.filter((note) => note.instrument !== 'orgue').length;
        calmes = attaques <= 2 ? calmes + 1 : 0;
        depuis = calmes >= 3 ? 0 : depuis + 1;
        expect(depuis).toBeLessThanOrEqual(22);
      }
    }
  });

  it('ne rejoue jamais deux fois le même passage', () => {
    for (const piece of PIECES) {
      const passages: string[] = [];
      for (const [i, mesure] of piece.entries()) {
        const chant = mesure.notes.filter((note) => CHANTEURS.includes(note.instrument));
        const texte = chant.map((note) => `${note.hauteur}@${note.instant.toFixed(1)}`).join(' ');
        if (i > 0 && piece[i - 1]!.section === mesure.section) passages[passages.length - 1] += `|${texte}`;
        else passages.push(`${mesure.section}:${texte}`);
      }
      const longs = passages.filter((passage) => !passage.startsWith('souffle'));
      expect(new Set(longs).size).toBe(longs.length);
    }
  });

  it('visite toutes les sections et revient au souffle après deux sections au plus', () => {
    for (const piece of PIECES) {
      expect(new Set(piece.slice(0, 120).map((mesure) => mesure.section))).toEqual(new Set(NOMS_SECTIONS));
      let sansSouffle = 0;
      for (const mesure of piece) {
        sansSouffle = mesure.section === 'souffle' ? 0 : sansSouffle + 1;
        expect(sansSouffle).toBeLessThanOrEqual(16);
      }
    }
  });

  it('garde un tempo de berceuse, entre 66 et 72 à la noire, à peine retenu en fin de section', () => {
    for (const piece of PIECES) {
      for (const [i, { duree }] of piece.slice(0, -1).entries()) {
        const suivante = piece[i + 1]!;
        const derniere = suivante.accord === SECTIONS[suivante.section][0];
        expect(duree).toBeGreaterThanOrEqual((3 * 60) / 72);
        expect(duree).toBeLessThanOrEqual(((3 * 60) / 66) * (derniere ? 1.08 : 1));
      }
    }
  });

  it("reste dans un registre doux et n'attaque jamais hors de sa mesure", () => {
    for (const { duree, notes } of PIECES.flat()) {
      for (const note of notes) {
        expect(note.hauteur).toBeGreaterThanOrEqual(43);
        expect(note.hauteur).toBeLessThanOrEqual(88);
        expect(note.instant).toBeGreaterThanOrEqual(0);
        expect(note.instant).toBeLessThan(duree);
        expect(note.duree).toBeGreaterThan(0);
        expect(note.intensite).toBeGreaterThan(0);
        expect(note.intensite).toBeLessThanOrEqual(1);
      }
    }
  });

  it("s'amincit avec la tension : presque tout se tait avant le danger maximal, sauf la nappe", () => {
    const notes = PIECES.flat().flatMap((mesure) => mesure.notes);
    const restantes = (tension: number) => notes.filter((note) => note.seuil > tension);
    expect(restantes(0)).toHaveLength(notes.length);
    expect(restantes(0.5).length).toBeLessThan(restantes(0.25).length);
    const bout = restantes(1);
    expect(new Set(bout.map((note) => note.instrument))).toEqual(new Set(['orgue']));
  });

  it('se rejoue à l’identique avec la même graine, et change avec une autre', () => {
    expect(composer(7, 40)).toEqual(composer(7, 40));
    expect(composer(7, 40)).not.toEqual(composer(8, 40));
  });
});

describe('recettes des effets', () => {
  const NIVEAUX_DE_FUSION = TOUS_LES_NIVEAUX.filter((niveau) => niveau > 1);
  const CHAINES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 30];

  /** La note qu'on retient d'une fusion : la plus haute du vibraphone. */
  function tete(notes: readonly Note[]): number {
    return Math.max(...notes.filter((note) => note.instrument === 'vibraphone').map((note) => note.hauteur));
  }

  function finDe(notes: readonly Note[]): number {
    return Math.max(...notes.map((note) => note.instant + note.duree));
  }

  function fusionSur(accord: Accord, niveau: Niveau, chaine = 1): readonly Note[] {
    return composerFusion(niveau, chaine, () => accord);
  }

  it('réduit la plus petite fusion à une seule note de vibraphone', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      expect(fusionSur(accord, 2).map((note) => note.instrument)).toEqual(['vibraphone']);
    }
  });

  it('fait monter la note de tête à chaque niveau', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      const tetes = NIVEAUX_DE_FUSION.map((niveau) => tete(fusionSur(accord, niveau)));
      for (const [i, note] of tetes.slice(1).entries()) expect(note, accord.nom).toBeGreaterThan(tetes[i]!);
    }
  });

  it('enrichit la fusion à chaque niveau : plus de notes, plus de matière, plus de durée', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      const fusions = NIVEAUX_DE_FUSION.map((niveau) => fusionSur(accord, niveau));
      for (const [i, fusion] of fusions.slice(1).entries()) {
        const avant = fusions[i]!;
        const matiere = (notes: readonly Note[]) => notes.reduce((somme, note) => somme + note.intensite, 0);
        expect(fusion.length).toBeGreaterThanOrEqual(avant.length);
        expect(matiere(fusion)).toBeGreaterThan(matiere(avant));
        expect(finDe(fusion)).toBeGreaterThan(finDe(avant));
      }
      expect(fusions.at(-1)!.length).toBeGreaterThan(4 * fusions[2]!.length);
    }
  });

  it('donne au Soleil un accord ample, un grave rond et une traîne', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      const soleil = fusionSur(accord, 11);
      const debut = soleil.filter((note) => note.instant < 0.35).map((note) => note.hauteur);
      expect(Math.max(...debut) - Math.min(...debut)).toBeGreaterThanOrEqual(24);
      expect(soleil.some((note) => note.instrument === 'contrebasse' && note.duree > 2)).toBe(true);
      expect(soleil.filter((note) => note.instant > 0.6).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("fait monter une chaîne note après note, même quand l'accord change entre deux fusions", () => {
    for (const avant of TOUS_LES_ACCORDS) {
      for (const apres of TOUS_LES_ACCORDS) {
        const chaine = ([3, 4, 5, 6, 7, 8] as const).map((niveau, i) =>
          tete(fusionSur(i % 2 === 0 ? avant : apres, niveau, i + 1)),
        );
        for (const [i, note] of chaine.slice(1).entries()) expect(note).toBeGreaterThan(chaine[i]!);
      }
    }
  });

  it('distingue deux fusions du même niveau selon leur rang dans la chaîne', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      const tetes = [1, 2, 3, 4, 5].map((chaine) => tete(fusionSur(accord, 4, chaine)));
      for (const [i, note] of tetes.slice(1).entries()) expect(note).toBeGreaterThan(tetes[i]!);
    }
  });

  const EFFETS: Record<string, (harmonie: Harmonie) => readonly Note[]> = {
    ...Object.fromEntries(
      NIVEAUX_DE_FUSION.flatMap((niveau) =>
        CHAINES.map((chaine) => [
          `fusion ${niveau}, chaîne ${chaine}`,
          (harmonie: Harmonie) => composerFusion(niveau, chaine, harmonie),
        ]),
      ),
    ),
    ...Object.fromEntries(
      NIVEAUX_DE_FUSION.map((niveau) => [`étoile ${niveau}`, (h: Harmonie) => composerEtoile(niveau, h)]),
    ),
    supernova: (harmonie) => composerSupernova(harmonie, new Hasard(3)),
    'objet gagné': composerObjetGagne,
    record: composerRecord,
    fin: composerFin,
    choix: composerChoix,
    annulation: composerAnnulation,
    refus: composerRefus,
  };

  it('ne joue que des notes accordées, sans jamais devenir strident', () => {
    for (const [nom, composer] of Object.entries(EFFETS)) {
      for (const accord of TOUS_LES_ACCORDS) {
        for (const note of composer(() => accord)) {
          const classes = [accord.basse, ...accord.voix].map((voix) => voix % 12);
          const juste = classes.includes(note.hauteur % 12) || !grince(note.hauteur, accord);
          expect(juste, `${nom} : ${note.hauteur} sur ${accord.nom}`).toBe(true);
          expect(note.hauteur, nom).toBeLessThanOrEqual(92);
          expect(note.hauteur, nom).toBeGreaterThanOrEqual(43);
          expect(note.intensite, nom).toBeGreaterThan(0);
          expect(note.intensite, nom).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it("suit la grille en route : une note s'accorde à son arrivée et s'étouffe avant de grincer", () => {
    const grille = [...SECTIONS.berceuse.slice(-1), ...SECTIONS.orbite, ...SECTIONS.faceCachee];
    const harmonie: Harmonie = (retard) => grille[Math.floor(Math.max(0, retard) / 0.8)]!;
    for (const [nom, composer] of Object.entries(EFFETS)) {
      for (const note of composer(harmonie)) {
        const voixTenue = harmonie(note.instant).voix.includes(note.hauteur);
        if (note.instrument === 'contrebasse' || voixTenue) continue;
        for (let t = note.instant; t < note.instant + note.duree - 0.11; t += 0.02) {
          expect(grince(note.hauteur, harmonie(t)), `${nom} : ${note.hauteur} à ${t.toFixed(2)} s`).toBe(false);
        }
      }
    }
  });

  it('garde les gestes de menu minuscules', () => {
    for (const composer of [composerChoix, composerAnnulation, composerRefus]) {
      const notes = composer(() => SECTIONS.berceuse[0]!);
      expect(finDe(notes)).toBeLessThan(0.45);
      expect(Math.max(...notes.map((note) => note.intensite))).toBeLessThan(0.35);
    }
  });

  it('monte pour choisir et redescend pour annuler', () => {
    const accord = SECTIONS.berceuse[0]!;
    const melodie = (notes: readonly Note[]) => notes.map((note) => note.hauteur);
    const [avant, apres] = melodie(composerChoix(() => accord));
    expect(apres).toBeGreaterThan(avant!);
    expect(melodie(composerAnnulation(() => accord))).toEqual([apres, avant]);
  });

  it('endort les astres : la fin descend, ralentit et faiblit', () => {
    for (const accord of TOUS_LES_ACCORDS) {
      const chant = composerFin(() => accord).filter((note) => note.instrument === 'vibraphone');
      expect(chant.length).toBeGreaterThanOrEqual(6);
      const pas = chant.slice(1).map((note, i) => note.instant - chant[i]!.instant);
      for (const [i, note] of chant.slice(1).entries()) {
        expect(note.hauteur).toBeLessThan(chant[i]!.hauteur);
        expect(note.intensite).toBeLessThan(chant[i]!.intensite);
        if (i > 0) expect(pas[i]).toBeGreaterThan(pas[i - 1]!);
      }
    }
  });

  it('fait pleuvoir la supernova après la déflagration, de plus en plus doucement', () => {
    const notes = composerSupernova(() => SECTIONS.berceuse[0]!, new Hasard(5));
    const montee = notes.filter((note) => note.instant < 0.45).map((note) => note.hauteur);
    expect(montee).toEqual([...montee].sort((a, b) => a - b));
    expect(montee.length).toBeGreaterThanOrEqual(6);
    const pluie = notes.filter((note) => note.instrument === 'celesta' && note.instant > 0.9);
    expect(pluie.length).toBeGreaterThanOrEqual(12);
    const moyenne = (gouttes: readonly Note[]) =>
      gouttes.reduce((somme, note) => somme + note.intensite, 0) / gouttes.length;
    const moitie = Math.floor(pluie.length / 2);
    expect(moyenne(pluie.slice(moitie))).toBeLessThan(moyenne(pluie.slice(0, moitie)));
  });
});

describe('limiteur d’impacts', () => {
  function admis(impacts: readonly (readonly [instant: number, force: number])[]): ImpactAdmis[] {
    const limiteur = creerLimiteurImpacts();
    return impacts.flatMap(([instant, force]) => limiteur.admettre(instant, force) ?? []);
  }

  it('laisse passer un impact isolé tel quel', () => {
    expect(admis([[10, 0.6]])).toEqual([{ instant: 10, force: 0.6 }]);
  });

  it('ignore les frôlements', () => {
    expect(admis([[1, 0], [2, 0.02], [3, Number.NaN]])).toEqual([]);
  });

  it('réduit deux cents impacts simultanés à quelques-uns, espacés et jamais en retard', () => {
    const passes = admis(Array.from({ length: 200 }, () => [5, 0.5] as const));
    expect(passes.length).toBeGreaterThanOrEqual(1);
    expect(passes.length).toBeLessThanOrEqual(4);
    for (const [i, { instant }] of passes.entries()) {
      if (i > 0) expect(instant - passes[i - 1]!.instant).toBeGreaterThan(0.029);
      expect(instant).toBeLessThanOrEqual(5.1);
    }
  });

  it("contient l'énergie d'une grêle continue : jamais plus que deux chocs francs réunis", () => {
    const grele = Array.from({ length: 3000 }, (_, i) => [i / 600, 1] as const);
    const passes = admis(grele);
    expect(passes.length / 5).toBeLessThanOrEqual(33);
    for (const { instant } of passes) {
      const voisins = passes.filter((autre) => autre.instant >= instant && autre.instant < instant + 0.2);
      expect(voisins.reduce((somme, autre) => somme + autre.force ** 2, 0)).toBeLessThan(2);
    }
  });

  it('égrène une grêle sans régularité : un rythme parfait bourdonnerait', () => {
    const passes = admis(Array.from({ length: 1200 }, (_, i) => [i / 600, 0.6] as const));
    const ecarts = passes.slice(1).map((impact, i) => impact.instant - passes[i]!.instant);
    const moyenne = ecarts.reduce((somme, ecart) => somme + ecart, 0) / ecarts.length;
    const dispersion = Math.sqrt(ecarts.reduce((somme, ecart) => somme + (ecart - moyenne) ** 2, 0) / ecarts.length);
    expect(dispersion / moyenne).toBeGreaterThan(0.12);
  });

  it('fait entendre un choc franc au milieu d’un crépitement', () => {
    const limiteur = creerLimiteurImpacts();
    for (let i = 0; i < 120; i++) limiteur.admettre(i / 240, 0.12);
    const choc = limiteur.admettre(0.5, 1);
    expect(choc).not.toBeNull();
    expect(choc!.instant).toBeLessThan(0.6);
    expect(choc!.force).toBeGreaterThan(0.7);
  });

  it('retrouve toute sa force après un silence', () => {
    const limiteur = creerLimiteurImpacts();
    for (let i = 0; i < 200; i++) limiteur.admettre(i / 200, 0.9);
    expect(limiteur.admettre(2.5, 0.9)!.force).toBeGreaterThan(0.88);
  });
});

describe('volumes et tension', () => {
  it('suit une loi perceptive et borne les valeurs folles', () => {
    const cas = [[0, 0], [0.5, 0.25], [1, 1], [0.7, 0.49], [-3, 0], [12, 1], [Number.NaN, 0]] as const;
    for (const [volume, gain] of cas) expect(gainPerceptif(volume)).toBeCloseTo(gain, 10);
  });

  it('ne bat pas quand la partie est calme', () => {
    expect(battement(0).force).toBe(0);
    expect(battement(0.1).force).toBe(0);
  });

  it('bat plus fort et plus vite à mesure que la tension monte', () => {
    const pas = [0.2, 0.35, 0.5, 0.65, 0.8, 1].map(battement);
    for (const [i, { force, periode }] of pas.slice(1).entries()) {
      expect(force).toBeGreaterThan(pas[i]!.force);
      expect(periode).toBeLessThan(pas[i]!.periode);
    }
    expect(pas[0]!.periode).toBeLessThan(1.4);
    expect(pas.at(-1)!.periode).toBeGreaterThan(0.45);
  });

  it('voile la musique et la baisse avec la tension', () => {
    expect(voile(0).volume).toBe(1);
    expect(voile(1).frequence).toBeLessThan(voile(0).frequence / 3);
    expect(voile(1).volume).toBeLessThan(0.75);
    expect(voile(0.5).frequence).toBeLessThan(voile(0.25).frequence);
  });

  it('monte vite vers le danger et revient lentement au calme', () => {
    expect(lisserTension(0, 1, 0.8)).toBeGreaterThan(0.6);
    expect(lisserTension(1, 0, 0.8)).toBeGreaterThan(0.6);
    expect(lisserTension(1, 0, 12)).toBeLessThan(0.02);
    expect(lisserTension(0.4, 1, 1000)).toBeLessThanOrEqual(1);
    expect(lisserTension(0.4, 0.4, 0.1)).toBeCloseTo(0.4, 10);
  });

  it('un effet léger ne relâche pas la musique effacée par un plus grand', () => {
    const effacer = creerEffacement();
    expect(effacer(0.12, 10, 4.2)).toEqual({ reste: 0.12, fin: 14.2 });
    expect(effacer(0.3, 10, 2.4)).toEqual({ reste: 0.12, fin: 14.2 });
    expect(effacer(0.5, 13.6, 1.4)).toEqual({ reste: 0.12, fin: 15 });
    expect(effacer(0.5, 20, 1.4)).toEqual({ reste: 0.5, fin: 21.4 });
    expect(effacer(0.1, 20.5, 5)).toEqual({ reste: 0.1, fin: 25.5 });
  });

  it('avance de la même façon quel que soit le découpage du temps', () => {
    let petitsPas = 0;
    for (let i = 0; i < 20; i++) petitsPas = lisserTension(petitsPas, 1, 0.05);
    expect(petitsPas).toBeCloseTo(lisserTension(0, 1, 1), 6);
  });
});

describe('réverbération', () => {
  const ECHANTILLONNAGE = 24000;
  const [gauche, droite] = calculerReponse({ duree: 1.5, graine: 1 }, ECHANTILLONNAGE);

  function energie(signal: Float32Array, debut: number, fin: number): number {
    return signal
      .subarray(debut * ECHANTILLONNAGE, fin * ECHANTILLONNAGE)
      .reduce((somme, valeur) => somme + valeur * valeur, 0);
  }

  it('dure ce qu’on lui demande et se termine sans claquer', () => {
    for (const canal of [gauche, droite]) {
      expect(canal).toHaveLength(36000);
      expect(canal.every(Number.isFinite)).toBe(true);
      expect(Math.max(...canal.slice(-240).map(Math.abs))).toBeLessThan(0.001);
    }
  });

  it('décroît sans cesse après la première bouffée', () => {
    const tranches = Array.from({ length: 14 }, (_, i) => energie(gauche, i / 10, (i + 1) / 10));
    for (const [i, tranche] of tranches.slice(2).entries()) expect(tranche).toBeLessThan(tranches[i + 1]!);
  });

  it("s'assombrit en s'éteignant, comme une petite pièce tapissée", () => {
    const pentes = gauche.map((valeur, i) => valeur - (gauche[i - 1] ?? 0));
    const clarte = (debut: number, fin: number) => energie(pentes, debut, fin) / energie(gauche, debut, fin);
    expect(clarte(0.9, 1.2)).toBeLessThan(clarte(0.02, 0.15) / 2);
  });

  /** Niveau d'une note tenue, son direct et salle mêlés, tel que le rend un ConvolverNode normalisé. */
  function niveauDansLaSalle(canaux: readonly Float32Array[], hertz: number, envoi: number): number {
    const carres = canaux.reduce((somme, canal) => somme + canal.reduce((total, x) => total + x * x, 0), 0);
    const puissance = Math.sqrt(carres / (canaux.length * canaux[0]!.length));
    const echelle = (envoi * 0.00125 * 44100) / (48000 * puissance);
    const [cos, sin] = [Math.cos((2 * Math.PI * hertz) / 48000), Math.sin((2 * Math.PI * hertz) / 48000)];
    const energies = canaux.map((canal) => {
      let [x, y, reel, imaginaire] = [1, 0, 0, 0];
      for (const valeur of canal) {
        reel += valeur * x;
        imaginaire += valeur * y;
        [x, y] = [x * cos - y * sin, x * sin + y * cos];
      }
      return (1 + echelle * reel) ** 2 + (echelle * imaginaire) ** 2;
    });
    return 10 * Math.log10(energies.reduce((somme, energie) => somme + energie, 0) / energies.length);
  }

  it('ne favorise aucune note : ni trou ni bosse sur toute la tessiture jouée', () => {
    const notes = new Set(TOUTES_LES_GAMMES.flatMap((gamme) => [...Array(17).keys()].map((i) => hauteur(gamme, i - 3))));
    for (const salle of Object.values(SALLES)) {
      const canaux = calculerReponse(salle, 48000);
      const niveaux = [...notes].map((note) => niveauDansLaSalle(canaux, frequence(note), 0.32));
      const moyenne = niveaux.reduce((somme, niveau) => somme + niveau, 0) / niveaux.length;
      for (const niveau of niveaux) expect(Math.abs(niveau - moyenne)).toBeLessThan(1.3);
    }
  });

  it('diffère entre la gauche et la droite, pour ouvrir l’espace', () => {
    const produit = gauche.reduce((somme, valeur, i) => somme + valeur * droite[i]!, 0);
    const norme = Math.sqrt(energie(gauche, 0, 1.5) * energie(droite, 0, 1.5));
    expect(Math.abs(produit / norme)).toBeLessThan(0.3);
  });
});

describe('ordonnancement de la musique', () => {
  interface Attaque {
    demandeA: number;
    instant: number;
    note: Note;
  }

  function creerSceneMusicale(graine = 1) {
    const attaques: Attaque[] = [];
    let maintenant = 0;
    const musique = creerMusique((note, debut) => {
      attaques.push({ demandeA: maintenant, instant: debut + note.instant, note });
    }, new Hasard(graine));
    return {
      attaques,
      musique,
      /** Fait vivre l'ordonnanceur de `debut` à `fin`, comme le ferait le minuteur du moteur. */
      vivre(debut: number, fin: number, tension = 0) {
        for (let t = debut; t < fin; t += 0.08) {
          maintenant = t;
          musique.avancer(t, tension);
        }
      },
    };
  }

  it('programme chaque note un peu avant son heure, jamais dans le passé ni très loin', () => {
    const { attaques, vivre } = creerSceneMusicale();
    vivre(0, 120);
    expect(attaques.length).toBeGreaterThan(200);
    for (const { demandeA, instant } of attaques) {
      expect(instant).toBeGreaterThanOrEqual(demandeA);
      expect(instant - demandeA).toBeLessThan(0.7);
    }
  });

  it('reprend sans rafale après un long arrêt, là où elle en était', () => {
    const { attaques, vivre } = creerSceneMusicale();
    vivre(0, 30);
    const avant = attaques.length;
    vivre(600, 601);
    const reprise = attaques.slice(avant);
    expect(reprise.length).toBeLessThan(16);
    for (const { demandeA, instant } of reprise) expect(instant).toBeGreaterThanOrEqual(demandeA);
  });

  it('dit quel accord sonne, y compris quelques secondes à l’avance', () => {
    const { attaques, musique, vivre } = creerSceneMusicale();
    vivre(0, 20);
    const prevu = [20.5, 22, 24, 26].map((t) => [t, musique.accordA(t)] as const);
    vivre(20, 40);
    for (const [t, accord] of prevu) {
      const derniereNappe = attaques.filter((a) => a.note.instrument === 'orgue' && a.instant <= t).slice(-4);
      expect(derniereNappe.map((a) => a.note.hauteur)).toEqual([...accord.voix]);
    }
  });

  it("s'amincit quand la tension monte", () => {
    const calme = creerSceneMusicale(4);
    const tendue = creerSceneMusicale(4);
    calme.vivre(0, 90);
    tendue.vivre(0, 90, 0.7);
    expect(tendue.attaques.length).toBeLessThan(0.75 * calme.attaques.length);
  });
});

describe('pouls du danger', () => {
  function ecouter(duree: number, tension: (t: number) => number): number[] {
    const coups: number[] = [];
    const pouls = creerPouls((instant) => coups.push(instant));
    for (let t = 0; t < duree; t += 0.08) pouls.avancer(t, tension(t));
    return coups;
  }

  it('se tait dans le calme et accélère avec le danger', () => {
    expect(ecouter(20, () => 0)).toEqual([]);
    const inquiet = ecouter(20, () => 0.35).length;
    const panique = ecouter(20, () => 1).length;
    expect(inquiet).toBeGreaterThan(14);
    expect(panique).toBeGreaterThan(1.4 * inquiet);
  });

  it("s'arrête dès le retour au calme et repart sans rafale", () => {
    const coups = ecouter(60, (t) => (t < 5 || t > 40 ? 0.8 : 0));
    expect(coups.filter((t) => t > 5.6 && t < 40)).toEqual([]);
    const reprise = coups.filter((t) => t >= 40);
    for (const [i, t] of reprise.slice(1).entries()) expect(t - reprise[i]!).toBeGreaterThan(0.4);
  });
});

/** Paramètre audio factice, aussi pointilleux que celui du navigateur. */
class ParamFactice {
  #valeur = 0;
  #regleALaMain = false;

  get value(): number {
    return this.#valeur;
  }

  set value(valeur: number) {
    this.#valeur = valeur;
    this.#regleALaMain = true;
  }

  #verifier(...nombres: number[]): this {
    if (!nombres.every(Number.isFinite)) throw new TypeError(`Valeur non finie : ${nombres.join(', ')}`);
    if (nombres.at(-1)! < 0) throw new RangeError('Instant négatif');
    return this;
  }

  setValueAtTime(valeur: number, instant: number): this {
    return this.#verifier(valeur, instant);
  }

  linearRampToValueAtTime(valeur: number, instant: number): this {
    return this.#verifier(valeur, instant);
  }

  exponentialRampToValueAtTime(valeur: number, instant: number): this {
    if (valeur === 0) throw new RangeError('Une rampe exponentielle ne peut pas atteindre zéro');
    return this.#verifier(valeur, instant);
  }

  setTargetAtTime(valeur: number, instant: number, inertie: number): this {
    return this.#verifier(valeur, inertie, instant);
  }

  setValueCurveAtTime(courbe: Float32Array, instant: number, duree: number): this {
    if (courbe.length < 2 || duree <= 0) throw new RangeError('Courbe vide');
    if (this.#regleALaMain) throw new Error('Une valeur puis une courbe : si la courbe part en retard, Chrome ne la joue pas');
    return this.#verifier(...courbe, duree, instant);
  }

  cancelScheduledValues(instant: number): this {
    return this.#verifier(instant);
  }
}

class NoeudFactice {
  readonly gain = new ParamFactice();
  readonly pan = new ParamFactice();
  readonly frequency = new ParamFactice();
  readonly detune = new ParamFactice();
  readonly Q = new ParamFactice();
  readonly playbackRate = new ParamFactice();
  readonly threshold = new ParamFactice();
  readonly knee = new ParamFactice();
  readonly ratio = new ParamFactice();
  readonly attack = new ParamFactice();
  readonly release = new ParamFactice();
  type = '';
  loop = false;
  buffer: unknown = null;
  curve: Float32Array | null = null;
  onended: (() => void) | null = null;
  debut = Infinity;
  fin = Infinity;
  readonly #ctx: ContexteFactice;

  constructor(ctx: ContexteFactice, reglages: Record<string, unknown> = {}) {
    const nombres = Object.values(reglages).filter((reglage) => typeof reglage === 'number');
    if (!nombres.every(Number.isFinite)) throw new TypeError(`Réglage non fini : ${nombres.join(', ')}`);
    this.#ctx = ctx;
    ctx.noeuds.add(this);
  }

  connect<T>(destination: T): T {
    return destination;
  }

  disconnect(): void {
    this.#ctx.noeuds.delete(this);
  }

  setPeriodicWave(): void {}

  start(instant = 0): void {
    if (!(instant >= 0)) throw new RangeError('Départ négatif');
    this.debut = instant;
    this.#ctx.sources.add(this);
  }

  stop(instant = 0): void {
    if (this.debut === Infinity) throw new Error('Arrêt avant départ');
    if (!(instant >= 0)) throw new RangeError('Arrêt négatif');
    this.fin = instant;
  }
}

/**
 * Contexte audio factice : il n'existe pas de Web Audio dans Node. Il vérifie les arguments, tient le
 * compte des nœuds encore branchés et fait vieillir les sources quand le test avance l'horloge.
 */
class ContexteFactice {
  readonly noeuds = new Set<NoeudFactice>();
  readonly sources = new Set<NoeudFactice>();
  readonly sampleRate = 8000;
  readonly destination = {};
  state: AudioContextState = 'suspended';
  currentTime = 0;
  onstatechange: (() => void) | null = null;
  refuse = false;

  creerNoeud = (): NoeudFactice => new NoeudFactice(this);
  createGain = this.creerNoeud;
  createOscillator = this.creerNoeud;
  createBiquadFilter = this.creerNoeud;
  createBufferSource = this.creerNoeud;
  createConvolver = this.creerNoeud;
  createDynamicsCompressor = this.creerNoeud;
  createWaveShaper = this.creerNoeud;
  createStereoPanner = this.creerNoeud;
  createPeriodicWave = (): object => ({});
  createBuffer = (canaux: number, longueur: number): object => {
    const donnees = Array.from({ length: canaux }, () => new Float32Array(longueur));
    return { getChannelData: (canal: number) => donnees[canal], duration: longueur / this.sampleRate };
  };

  resume(): Promise<void> {
    if (this.refuse) return Promise.reject(new Error('Lecture refusée'));
    return Promise.resolve().then(() => this.changerEtat('running'));
  }

  suspend(): Promise<void> {
    return Promise.resolve().then(() => this.changerEtat('suspended'));
  }

  close(): Promise<void> {
    return Promise.resolve().then(() => this.changerEtat('closed'));
  }

  changerEtat(etat: AudioContextState): void {
    this.state = etat;
    this.onstatechange?.();
  }

  avancer(secondes: number): void {
    if (this.state !== 'running') return;
    this.currentTime += secondes;
    for (const source of this.sources) {
      if (source.fin > this.currentTime) continue;
      this.sources.delete(source);
      source.onended?.();
    }
  }
}

describe('moteur', () => {
  const TOUS_LES_EFFETS: readonly EffetSonore[] = [
    ...TOUS_LES_NIVEAUX.flatMap((niveau): EffetSonore[] => [
      { type: 'lacher', niveau },
      { type: 'impact', niveau, force: 0.8 },
      { type: 'fusion', niveau, chaine: 1 },
      { type: 'etoile', niveau },
    ]),
    { type: 'supernova' },
    { type: 'meteorite' },
    { type: 'onde' },
    { type: 'objetGagne' },
    { type: 'choisir' },
    { type: 'annuler' },
    { type: 'refus' },
    { type: 'record' },
    { type: 'fin' },
    { type: 'bouton' },
  ];

  beforeEach(() => {
    vi.useFakeTimers();
    for (const constructeur of ['GainNode', 'BiquadFilterNode', 'StereoPannerNode']) vi.stubGlobal(constructeur, NoeudFactice);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Fait couler le temps du navigateur et celui du son ensemble, par pas de 40 ms. */
  async function vivre(contexte: ContexteFactice, secondes: number, aChaquePas?: (t: number) => void) {
    for (let t = 0; t < secondes; t += 0.04) {
      contexte.avancer(0.04);
      aChaquePas?.(t);
      await vi.advanceTimersByTimeAsync(40);
    }
  }

  async function demarrer(volumes = { musique: 0.5, effets: 0.7 }) {
    const contexte = new ContexteFactice();
    const moteur = creerMoteurSon({ creerContexte: () => contexte as unknown as AudioContext });
    moteur.reglerMusique(volumes.musique);
    moteur.reglerEffets(volumes.effets);
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(0);
    return { contexte, moteur };
  }

  function toutEssayer(moteur: MoteurSon): void {
    for (const effet of TOUS_LES_EFFETS) moteur.jouer(effet);
    moteur.tension(0.6);
    moteur.reglerMusique(0.4);
    moteur.reglerEffets(0.4);
    moteur.suspendre();
    moteur.reprendre();
  }

  it("ne crée aucun contexte avant d'être réveillé", async () => {
    const creerContexte = vi.fn(() => new ContexteFactice() as unknown as AudioContext);
    const moteur = creerMoteurSon({ creerContexte });
    toutEssayer(moteur);
    await vi.advanceTimersByTimeAsync(1000);
    expect(creerContexte).not.toHaveBeenCalled();
    moteur.reveiller();
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(1000);
    moteur.reveiller();
    expect(creerContexte).toHaveBeenCalledTimes(1);
  });

  it("reste sage quand le navigateur n'a pas d'audio ou le refuse", async () => {
    const refus = creerMoteurSon({
      creerContexte: () => {
        throw new Error('Aucune sortie audio');
      },
    });
    for (const moteur of [creerMoteurSon(), refus]) {
      moteur.reveiller();
      toutEssayer(moteur);
      moteur.reveiller();
      toutEssayer(moteur);
    }
    await vi.advanceTimersByTimeAsync(2000);
  });

  it("attend un vrai geste du joueur, pour que Chrome n'écrive pas d'avertissement", async () => {
    const gestes = { hasBeenActive: false };
    const contextes: ContexteFactice[] = [];
    vi.stubGlobal('navigator', { userActivation: gestes });
    vi.stubGlobal(
      'AudioContext',
      class extends ContexteFactice {
        constructor() {
          super();
          contextes.push(this);
        }
      },
    );
    const moteur = creerMoteurSon();
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(100);
    expect(contextes).toHaveLength(0);
    gestes.hasBeenActive = true;
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(100);
    expect(contextes.map((contexte) => contexte.state)).toEqual(['running']);
  });

  it("n'accumule rien tant que le contexte refuse de démarrer", async () => {
    const contexte = new ContexteFactice();
    contexte.refuse = true;
    const moteur = creerMoteurSon({ creerContexte: () => contexte as unknown as AudioContext });
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(500);
    const avant = contexte.noeuds.size;
    for (let i = 0; i < 50; i++) toutEssayer(moteur);
    await vi.advanceTimersByTimeAsync(2000);
    expect(contexte.noeuds.size).toBe(avant);
  });

  it('fait entendre le clic qui a réveillé le son', async () => {
    const contexte = new ContexteFactice();
    const moteur = creerMoteurSon({ creerContexte: () => contexte as unknown as AudioContext });
    moteur.reglerMusique(0);
    moteur.reveiller();
    moteur.jouer({ type: 'bouton' });
    const avant = contexte.sources.size;
    await vi.advanceTimersByTimeAsync(100);
    expect(contexte.sources.size).toBeGreaterThan(avant);
  });

  it('joue chaque effet du contrat, même avec des valeurs aberrantes', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    for (const effet of TOUS_LES_EFFETS) {
      const avant = contexte.sources.size;
      moteur.jouer(effet);
      expect(contexte.sources.size, effet.type).toBeGreaterThan(avant);
      await vivre(contexte, 12);
    }
    for (const force of [Number.NaN, -1, 0, 50, Infinity]) moteur.jouer({ type: 'impact', niveau: 3, force });
    for (const chaine of [Number.NaN, 0, -4, 1e9]) moteur.jouer({ type: 'fusion', niveau: 5, chaine });
    moteur.tension(Number.NaN);
    moteur.reglerMusique(Number.NaN);
    moteur.reglerEffets(Infinity);
    await vivre(contexte, 1);
  });

  it('ne calcule pas la musique quand son volume est nul, et la rend quand il remonte', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    const repos = contexte.sources.size;
    await vivre(contexte, 10, () => expect(contexte.sources.size).toBe(repos));
    moteur.reglerMusique(0.5);
    await vivre(contexte, 5);
    expect(contexte.sources.size).toBeGreaterThan(repos);
    moteur.reglerMusique(0);
    await vivre(contexte, 10);
    expect(contexte.sources.size).toBe(repos);
  });

  it('ne crée rien pour un effet quand leur volume est nul, pouls compris', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 0 });
    const repos = contexte.noeuds.size;
    moteur.tension(1);
    await vivre(contexte, 4, () => {
      moteur.jouer({ type: 'fusion', niveau: 11, chaine: 1 });
      expect(contexte.noeuds.size).toBe(repos);
    });
  });

  it('fait battre un pouls quand la tension monte, même sans musique', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    const repos = contexte.sources.size;
    let bat = false;
    moteur.tension(1);
    await vivre(contexte, 5, () => (bat ||= contexte.sources.size > repos));
    expect(bat).toBe(true);
    moteur.tension(0);
    await vivre(contexte, 15);
    expect(contexte.sources.size).toBe(repos);
  });

  it('se fige tout à fait quand on le suspend, puis reprend sans rafale', async () => {
    const { contexte, moteur } = await demarrer();
    await vivre(contexte, 20);
    const enCours = contexte.sources.size;
    moteur.suspendre();
    await vi.advanceTimersByTimeAsync(500);
    expect(contexte.state).toBe('suspended');
    expect(vi.getTimerCount()).toBe(0);
    const fige = contexte.noeuds.size;
    await vi.advanceTimersByTimeAsync(600_000);
    moteur.jouer({ type: 'fusion', niveau: 8, chaine: 1 });
    expect(contexte.noeuds.size).toBe(fige);
    moteur.reprendre();
    await vi.advanceTimersByTimeAsync(0);
    expect(contexte.state).toBe('running');
    await vivre(contexte, 0.3);
    expect(contexte.sources.size).toBeLessThan(enCours + 20);
  });

  it('un geste relance le son après une suspension', async () => {
    const { contexte, moteur } = await demarrer();
    moteur.suspendre();
    await vi.advanceTimersByTimeAsync(500);
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(0);
    expect(contexte.state).toBe('running');
  });

  it('repart aussi quand le navigateur a coupé le son de lui-même', async () => {
    const { contexte, moteur } = await demarrer();
    contexte.changerEtat('suspended');
    moteur.reprendre();
    await vi.advanceTimersByTimeAsync(0);
    expect(contexte.state).toBe('running');
    const avant = contexte.sources.size;
    await vivre(contexte, 3);
    expect(contexte.sources.size).toBeGreaterThan(avant);
  });

  it('repart même si on le reprend au moment exact où il se fige', async () => {
    const { contexte, moteur } = await demarrer();
    moteur.suspendre();
    vi.advanceTimersByTime(60);
    moteur.reprendre();
    await vi.advanceTimersByTimeAsync(0);
    expect(contexte.state).toBe('running');
    expect(vi.getTimerCount()).toBe(1);
  });

  it('figé par une pause, il ignore les gestes et le retour de la fenêtre, puis finit ce qu’il jouait', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    moteur.jouer({ type: 'onde' });
    await vivre(contexte, 0.2);
    const enCours = contexte.noeuds.size;
    moteur.figer();
    await vi.advanceTimersByTimeAsync(500);
    moteur.reveiller();
    await vi.advanceTimersByTimeAsync(500);
    expect(contexte.state, 'après un geste').toBe('suspended');
    moteur.suspendre();
    moteur.reprendre();
    await vi.advanceTimersByTimeAsync(500);
    expect(contexte.state, 'au retour de la fenêtre').toBe('suspended');
    moteur.degeler(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(contexte.state).toBe('running');
    expect(contexte.noeuds.size).toBe(enCours);
  });

  it('dégelé sans suite, il oublie les bruits en cours et ceux qui allaient venir', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    const repos = contexte.noeuds.size;
    moteur.jouer({ type: 'supernova' });
    await vivre(contexte, 0.6);
    expect(contexte.noeuds.size).toBeGreaterThan(repos + 20);
    moteur.figer();
    await vi.advanceTimersByTimeAsync(500);
    moteur.degeler(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(contexte.state).toBe('running');
    await vivre(contexte, 5, () => expect(contexte.noeuds.size).toBe(repos));
    moteur.jouer({ type: 'bouton' });
    expect(contexte.noeuds.size).toBeGreaterThan(repos);
    await vivre(contexte, 10);
    expect(contexte.noeuds.size).toBe(repos);
  });

  it('dégeler un son qui ne l’est pas ne coupe rien', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    moteur.jouer({ type: 'onde' });
    const enCours = contexte.noeuds.size;
    moteur.degeler(false);
    expect(contexte.noeuds.size).toBe(enCours);
  });

  it("étale la création d'un grand effet pour ne pas figer l'image", async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    const repos = contexte.sources.size;
    moteur.jouer({ type: 'supernova' });
    expect(contexte.sources.size - repos).toBeLessThan(45);
    const entendues = new Set(contexte.sources);
    await vivre(contexte, 7, () => contexte.sources.forEach((source) => entendues.add(source)));
    expect(entendues.size - repos).toBeGreaterThan(100);
  });

  it('abandonne la suite des effets en cours quand on coupe leur volume', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    moteur.jouer({ type: 'supernova' });
    await vivre(contexte, 1);
    moteur.reglerEffets(0);
    const avant = contexte.noeuds.size;
    await vivre(contexte, 3, () => expect(contexte.noeuds.size).toBeLessThanOrEqual(avant));
    moteur.reglerEffets(1);
    const repris = contexte.noeuds.size;
    await vivre(contexte, 3, () => expect(contexte.noeuds.size).toBeLessThanOrEqual(repris));
  });

  it('borne une rafale de deux cents effets', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    for (let i = 0; i < 200; i++) moteur.jouer(TOUS_LES_EFFETS[(i * 17) % TOUS_LES_EFFETS.length]!);
    expect(contexte.sources.size).toBeLessThan(700);
  });

  it('fait toujours entendre les grands moments, même en pleine réaction en chaîne', async () => {
    const { contexte, moteur } = await demarrer({ musique: 0, effets: 1 });
    await vivre(contexte, 3, (t) => moteur.jouer({ type: 'fusion', niveau: 7, chaine: Math.round(t / 0.04) }));
    for (const type of ['fin', 'supernova', 'record', 'objetGagne', 'onde', 'meteorite'] as const) {
      const avant = contexte.sources.size;
      moteur.jouer({ type });
      expect(contexte.sources.size, type).toBeGreaterThan(avant);
    }
  });

  it('laisse au Soleil toute son ampleur au bout d’une longue chaîne', async () => {
    const { contexte, moteur } = await demarrer();
    await vivre(contexte, 10);
    for (const [i, niveau] of ([5, 6, 7, 8, 9, 10] as const).entries()) {
      moteur.jouer({ type: 'fusion', niveau, chaine: i + 1 });
      await vivre(contexte, 0.24);
    }
    const avant = contexte.sources.size;
    moteur.jouer({ type: 'fusion', niveau: 11, chaine: 7 });
    expect(contexte.sources.size - avant).toBeGreaterThan(16);
  });

  it("ne laisse aucune fuite après une heure de partie", async () => {
    const { contexte, moteur } = await demarrer();
    await vivre(contexte, 1);
    let maximum = 0;
    let i = 0;
    await vivre(contexte, 3600, (t) => {
      if (Math.floor(t / 0.4) !== Math.floor((t - 0.04) / 0.4)) {
        moteur.jouer(TOUS_LES_EFFETS[(i++ * 17) % TOUS_LES_EFFETS.length]!);
        moteur.tension(Math.max(0, Math.sin(t / 30)));
      }
      maximum = Math.max(maximum, contexte.noeuds.size);
    });
    expect(maximum).toBeLessThan(1500);
    moteur.reglerMusique(0);
    moteur.tension(0);
    await vivre(contexte, 40);
    const repos = contexte.noeuds.size;
    const temoin = await demarrer({ musique: 0, effets: 0.7 });
    expect(repos).toBe(temoin.contexte.noeuds.size);
  }, 60_000);
});
