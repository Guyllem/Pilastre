import { beforeEach, describe, expect, test } from 'vitest';
import { Partie } from '../../src/jeu/partie.ts';
import { inscrire } from '../../src/jeu/palmares.ts';
import { REGLAGES_PAR_DEFAUT } from '../../src/jeu/reglages.ts';
import { BoiteEnMemoire, Stockage } from '../../src/jeu/stockage.ts';
import { PALMARES_VIDE } from './outils.ts';

const resultat = {
  score: 300, date: 5, plusGrand: 6, fusions: 3, lachers: 8, supernovas: 0, objetsUtilises: 0, duree: 40,
} as const;

let boite: BoiteEnMemoire;
beforeEach(() => {
  boite = new BoiteEnMemoire();
});

describe('stockage local', () => {
  test('au premier lancement : aucune partie, palmarès vide, réglages par défaut, règles à montrer', () => {
    const stockage = new Stockage(boite, 'a');
    expect(stockage.lirePartie()).toBeNull();
    expect(stockage.lirePalmares()).toEqual(PALMARES_VIDE);
    expect(stockage.lireReglages()).toEqual(REGLAGES_PAR_DEFAUT);
    expect(stockage.reglesVues).toBe(false);
  });

  test('tout ce qui est écrit se retrouve après une fermeture', () => {
    const avant = new Stockage(boite, 'a');
    const partie = Partie.nouvelle(3).exporter();
    const palmares = inscrire(PALMARES_VIDE, resultat).palmares;
    avant.prendreLaMain();
    avant.ecrirePartie(partie);
    avant.ecrirePalmares(palmares);
    avant.ecrireReglages({ musique: 0.2, effets: 0, animationsReduites: true });
    avant.marquerReglesVues();

    const apres = new Stockage(boite, 'b');
    expect(apres.lirePartie()).toEqual(partie);
    expect(apres.lirePalmares()).toEqual(palmares);
    expect(apres.lireReglages()).toEqual({ musique: 0.2, effets: 0, animationsReduites: true });
    expect(apres.reglesVues).toBe(true);
  });

  test('effacer la partie laisse le palmarès et les réglages', () => {
    const stockage = new Stockage(boite, 'a');
    stockage.prendreLaMain();
    stockage.ecrirePartie(Partie.nouvelle(3).exporter());
    stockage.ecrirePalmares(inscrire(PALMARES_VIDE, resultat).palmares);
    stockage.effacerPartie();
    expect(stockage.lirePartie()).toBeNull();
    expect(stockage.lirePalmares().meilleures).toHaveLength(1);
  });

  test('tout effacer remet le jeu comme au premier lancement, sans toucher aux données des autres', () => {
    boite.setItem('autre-site', 'précieux');
    const stockage = new Stockage(boite, 'a');
    stockage.prendreLaMain();
    stockage.ecrirePartie(Partie.nouvelle(3).exporter());
    stockage.ecrireReglages({ musique: 0, effets: 0, animationsReduites: true });
    stockage.ecrirePalmares(inscrire(PALMARES_VIDE, resultat).palmares);
    stockage.marquerReglesVues();
    stockage.toutEffacer();
    expect([...boite.contenu.keys()]).toEqual(['autre-site']);
    expect(stockage.reglesVues).toBe(false);
  });

  test('des données illisibles n’empêchent jamais le jeu de démarrer', () => {
    const source = new Stockage(boite, 'a');
    source.prendreLaMain();
    source.ecrirePartie(Partie.nouvelle(3).exporter());
    source.ecrirePalmares(PALMARES_VIDE);
    source.ecrireReglages(REGLAGES_PAR_DEFAUT);
    for (const cle of boite.contenu.keys()) boite.setItem(cle, '{abîmé');
    const stockage = new Stockage(boite, 'b');
    expect(stockage.lirePartie()).toBeNull();
    expect(stockage.lirePalmares()).toEqual(PALMARES_VIDE);
    expect(stockage.lireReglages()).toEqual(REGLAGES_PAR_DEFAUT);
  });

  test('un stockage refusé par le navigateur est signalé, sans exception', () => {
    const refuse = () => {
      throw new Error('interdit');
    };
    const stockage = new Stockage({ getItem: refuse, setItem: refuse, removeItem: refuse }, 'a');
    expect(stockage.disponible).toBe(false);
    expect(() => stockage.toutEffacer()).not.toThrow();
    expect(new Stockage(null, 'a').disponible).toBe(false);
    expect(new Stockage(boite, 'a').disponible).toBe(true);
  });
});

test('sans stockage, la partie et les scores survivent en mémoire tant que la fenêtre reste ouverte', () => {
  const refuse = () => {
    throw new Error('interdit');
  };
  for (const boite of [null, { getItem: refuse, setItem: refuse, removeItem: refuse }]) {
    const stockage = new Stockage(boite, 'a');
    const partie = Partie.nouvelle(3);
    partie.lacher();
    stockage.prendreLaMain();
    expect(stockage.ecrirePartie(partie.exporter())).toBe(true);
    stockage.ecrirePalmares(inscrire(PALMARES_VIDE, resultat).palmares);
    expect(stockage.lirePartie()).toEqual(partie.exporter());
    stockage.effacerPartie();
    expect(stockage.lirePartie()).toBeNull();
    expect(stockage.lirePalmares().meilleures).toHaveLength(1);
    expect(stockage.disponible).toBe(false);
  }
});

describe('stockage plein', () => {
  /** Boîte qui n'accepte qu'un certain nombre de caractères, comme le quota d'un navigateur. */
  class BoiteEtroite extends BoiteEnMemoire {
    place: number;

    constructor(place: number) {
      super();
      this.place = place;
    }

    override setItem(cle: string, valeur: string): void {
      const occupee = [...this.contenu].reduce((somme, [c, v]) => somme + (c === cle ? 0 : c.length + v.length), 0);
      if (occupee + cle.length + valeur.length > this.place) throw new Error('plein');
      super.setItem(cle, valeur);
    }
  }

  test('s’il ne reste pas de quoi enregistrer une partie, le joueur est prévenu dès l’accueil', () => {
    expect(new Stockage(new BoiteEtroite(400), 'a').disponible).toBe(false);
    expect(new Stockage(new BoiteEtroite(200_000), 'a').disponible).toBe(true);
  });

  test('s’il était déjà plein, la partie et les scores enregistrés restent visibles', () => {
    const boite = new BoiteEtroite(200_000);
    const avant = new Stockage(boite, 'a');
    const partie = Partie.nouvelle(3).exporter();
    avant.prendreLaMain();
    avant.ecrirePartie(partie);
    avant.ecrirePalmares(inscrire(PALMARES_VIDE, resultat).palmares);
    boite.place = 6_000;
    const apres = new Stockage(boite, 'b');
    expect(apres.disponible).toBe(false);
    expect(apres.lirePartie()).toEqual(partie);
    expect(apres.lirePalmares().meilleures).toHaveLength(1);
  });

  test('s’il se remplit en cours de route, rien n’est perdu tant que la fenêtre reste ouverte', () => {
    const boite = new BoiteEtroite(200_000);
    const stockage = new Stockage(boite, 'a');
    stockage.ecrireReglages({ musique: 0.1, effets: 0.2, animationsReduites: false });
    stockage.prendreLaMain();
    boite.place = 0;
    const partie = Partie.nouvelle(3).exporter();
    expect(stockage.ecrirePartie(partie)).toBe(true);
    expect(stockage.disponible).toBe(false);
    expect(stockage.lirePartie()).toEqual(partie);
    expect(stockage.lireReglages().musique).toBe(0.1);
    expect(stockage.aLaMain).toBe(true);
    stockage.ecrirePalmares(inscrire(PALMARES_VIDE, resultat).palmares);
    expect(stockage.lirePalmares().meilleures).toHaveLength(1);
  });

  test('« Tout effacer » vide aussi le navigateur, qui accepte encore de supprimer', () => {
    const boite = new BoiteEtroite(200_000);
    const avant = new Stockage(boite, 'a');
    avant.prendreLaMain();
    avant.ecrirePartie(Partie.nouvelle(3).exporter());
    avant.ecrirePalmares(inscrire(PALMARES_VIDE, resultat).palmares);
    boite.place = 6_000;
    const apres = new Stockage(boite, 'b');
    expect(apres.disponible).toBe(false);
    apres.toutEffacer();
    expect(apres.lirePartie()).toBeNull();
    expect([...boite.contenu.keys()]).toEqual([]);
  });
});

describe('le jeu ouvert dans deux fenêtres', () => {
  test('une fenêtre oubliée n’écrase pas la partie continuée ailleurs', () => {
    const oubliee = new Stockage(boite, 'a');
    const active = new Stockage(boite, 'b');
    const ancienne = Partie.nouvelle(1);
    const recente = Partie.nouvelle(2);

    oubliee.prendreLaMain();
    expect(oubliee.ecrirePartie(ancienne.exporter())).toBe(true);
    active.prendreLaMain();
    expect(active.ecrirePartie(recente.exporter())).toBe(true);

    expect(oubliee.aLaMain).toBe(false);
    expect(oubliee.ecrirePartie(ancienne.exporter())).toBe(false);
    oubliee.effacerPartie();
    expect(active.lirePartie()).toEqual(recente.exporter());
  });

  test('la fenêtre oubliée peut reprendre la main', () => {
    const a = new Stockage(boite, 'a');
    const b = new Stockage(boite, 'b');
    a.prendreLaMain();
    b.prendreLaMain();
    a.prendreLaMain();
    expect(a.aLaMain).toBe(true);
    expect(b.aLaMain).toBe(false);
  });

  test('sans prise de main, une fenêtre n’écrit aucune partie', () => {
    expect(new Stockage(boite, 'a').ecrirePartie(Partie.nouvelle(1).exporter())).toBe(false);
  });
});
