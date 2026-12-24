import { DUREE_ONDE } from '../jeu/constantes.ts';
import { deplacementOnde } from '../jeu/onde.ts';
import { Voix, frapper, soutenir, type Atelier } from './atelier.ts';
import { entre } from './tirages.ts';

/** Les sons sans mélodie : papier, bois tendre, souffles et grondements. */

export interface Choc {
  /** Hauteur du corps qui résonne, en hertz. */
  readonly frequence: number;
  readonly force: number;
  /** Part du froissement de papier au contact, 1 par défaut. */
  readonly papier?: number;
}

/** Un choc feutré : un corps de bois tendre et le papier qu'il froisse. */
export function choquer(atelier: Atelier, sortie: AudioNode, instant: number, choc: Choc): void {
  const { frequence, force, papier = 1 } = choc;
  const voix = new Voix(atelier);

  const corps = voix.gain();
  const fin = frapper(corps.gain, {
    instant,
    crete: force,
    attaque: 0.003,
    extinction: 0.09 + 18 / frequence,
  });
  const bois = voix.oscillateur('sinus', frequence * 1.4, instant, fin);
  bois.frequency.setTargetAtTime(frequence, instant, 0.012);
  bois.connect(corps).connect(sortie);

  const contact = voix.gain();
  const finContact = frapper(contact.gain, {
    instant,
    crete: force * 0.5 * papier,
    attaque: 0.002,
    extinction: 0.05 + 6 / frequence,
  });
  voix
    .bruit(instant, finContact)
    .connect(voix.filtre('lowpass', Math.min(2200, 500 + frequence * 4)))
    .connect(contact)
    .connect(sortie);
}

/** Le « pop » d'une fusion : une petite bulle qui crève en montant. */
export function buller(atelier: Atelier, sortie: AudioNode, instant: number, frequence: number, force: number): void {
  const voix = new Voix(atelier);
  const enveloppe = voix.gain();
  const fin = frapper(enveloppe.gain, {
    instant,
    crete: force,
    attaque: 0.006,
    extinction: 0.09 + 14 / frequence,
  });
  const bulle = voix.oscillateur('sinus', frequence * 0.6, instant, fin);
  bulle.frequency.exponentialRampToValueAtTime(frequence * 1.4, instant + 0.07);
  bulle.connect(enveloppe).connect(sortie);
}

export interface Souffle {
  /** Couleur du souffle au départ et à l'arrivée, en hertz. */
  readonly de: number;
  readonly vers: number;
  readonly volume: number;
  readonly montee: number;
  readonly descente: number;
}

/** Un souffle d'air qui enfle puis retombe en changeant de couleur. */
export function souffler(atelier: Atelier, sortie: AudioNode, instant: number, souffle: Souffle): void {
  const { de, vers, volume, montee, descente } = souffle;
  const voix = new Voix(atelier);
  const enveloppe = voix.gain();
  const fin = soutenir(enveloppe.gain, { instant, niveau: volume, attaque: montee, duree: montee, relache: descente });
  const couleur = voix.filtre('bandpass', de, 0.9);
  couleur.frequency.setValueAtTime(de, instant);
  couleur.frequency.exponentialRampToValueAtTime(vers, fin);
  voix.bruit(instant, fin).connect(couleur).connect(enveloppe).connect(sortie);
}

/** Une allumette : le grattement irrégulier du frottoir, puis la flamme qui prend. */
export function craquerAllumette(atelier: Atelier, sortie: AudioNode, instant: number, volume: number): void {
  const duree = 0.13;
  const grains = Float32Array.from({ length: 40 }, (_, i) => {
    const appui = Math.max(0, Math.sin(Math.PI * (i / 39) ** 0.7));
    return volume * appui * entre(atelier.hasard, 0.15, 1) ** 2;
  });
  const voix = new Voix(atelier);
  const grattement = voix.gain();
  grattement.gain.setValueCurveAtTime(grains, instant, duree);
  voix
    .bruit(instant, instant + duree)
    .connect(voix.filtre('bandpass', 2300, 0.8))
    .connect(grattement)
    .connect(sortie);
  souffler(atelier, sortie, instant + 0.09, { de: 700, vers: 380, volume: volume * 0.5, montee: 0.08, descente: 0.4 });
}

/** L'onde gravitationnelle : un grave qui penche, enfle et tangue exactement comme le conteneur. */
export function onduler(atelier: Atelier, sortie: AudioNode, instant: number, frequence: number, volume: number): void {
  const points = Array.from({ length: 129 }, (_, i) => deplacementOnde((DUREE_ONDE * i) / 128).x);
  const amplitude = Math.max(...points.map(Math.abs));
  const courbe = (valeur: (tangage: number, enveloppe: number) => number) =>
    Float32Array.from(points, (x, i) => valeur(x / amplitude, Math.sin((Math.PI * i) / 128) ** 2));

  const fin = instant + DUREE_ONDE;
  const voix = new Voix(atelier);
  const place = voix.place(0);
  place.pan.setValueCurveAtTime(courbe((tangage) => 0.6 * tangage), instant, DUREE_ONDE);
  place.connect(sortie);

  const houle = voix.gain();
  houle.gain.setValueCurveAtTime(
    courbe((tangage, enveloppe) => volume * enveloppe * (0.55 + 0.45 * Math.abs(tangage))),
    instant,
    DUREE_ONDE,
  );
  const voile = voix.filtre('lowpass', 300);
  voile.frequency.setValueCurveAtTime(courbe((tangage) => 260 + 420 * Math.abs(tangage)), instant, DUREE_ONDE);
  voile.connect(houle).connect(place);
  for (const rapport of [1, 1.5]) {
    const source = voix.oscillateur('corde', frequence * rapport, instant, fin);
    source.detune.setValueCurveAtTime(courbe((tangage) => 130 * tangage), instant, DUREE_ONDE);
    source.connect(voile);
  }

  const air = voix.gain();
  air.gain.setValueCurveAtTime(
    courbe((tangage, enveloppe) => 0.5 * volume * enveloppe * Math.abs(tangage)),
    instant,
    DUREE_ONDE,
  );
  voix.bruit(instant, fin).connect(voix.filtre('lowpass', 420)).connect(air).connect(place);
}

/** La déflagration de la supernova : ronde et sourde, sans aucun claquement. */
export function deflagrer(atelier: Atelier, sortie: AudioNode, instant: number, volume: number): void {
  const voix = new Voix(atelier);
  for (const [timbre, depart, arrivee, part, extinction] of [
    ['sinus', 170, 55, 1, 1.8],
    ['corde', 230, 98, 0.4, 1.3],
  ] as const) {
    const enveloppe = voix.gain();
    const fin = frapper(enveloppe.gain, { instant, crete: volume * part, attaque: 0.018, extinction });
    const corps = voix.oscillateur(timbre, depart, instant, fin);
    corps.frequency.setTargetAtTime(arrivee, instant, 0.11);
    corps.connect(enveloppe).connect(sortie);
  }
  const nuage = voix.gain();
  const fin = frapper(nuage.gain, { instant, crete: volume * 0.7, attaque: 0.03, extinction: 2.2 });
  const couleur = voix.filtre('lowpass', 1500);
  couleur.frequency.setValueAtTime(1500, instant);
  couleur.frequency.setTargetAtTime(180, instant, 0.3);
  voix.bruit(instant, fin).connect(couleur).connect(nuage).connect(sortie);
}

/** Un double battement de cœur, plus rond que grave pour rester audible sur de petits haut-parleurs. */
export function battre(atelier: Atelier, sortie: AudioNode, instant: number, frequence: number, force: number): void {
  for (const [retard, part] of [
    [0, 1],
    [0.17, 0.62],
  ] as const) {
    const voix = new Voix(atelier);
    const debut = instant + retard;
    const enveloppe = voix.gain();
    const fin = frapper(enveloppe.gain, { instant: debut, crete: force * part, attaque: 0.02, extinction: 0.3 });
    const coeur = voix.oscillateur('corde', frequence * 1.25, debut, fin);
    coeur.frequency.setTargetAtTime(frequence, debut, 0.03);
    coeur.connect(voix.filtre('lowpass', 260, 0.5)).connect(enveloppe).connect(sortie);
  }
}
