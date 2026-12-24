import { Hasard } from '../jeu/hasard.ts';

export interface Salle {
  /** Durée de la résonance, en secondes. */
  readonly duree: number;
  readonly graine: number;
}

/**
 * Les deux salles du jeu. Leurs graines ont été choisies parmi plusieurs centaines : une salle tirée au
 * sort renforce ou étouffe certaines notes de 3 dB, celles-ci les laissent toutes à 1,2 dB près.
 */
export const SALLES = {
  musique: { duree: 1.6, graine: 322 },
  effets: { duree: 1, graine: 150 },
} as const satisfies Record<string, Salle>;

/** La pièce : clarté au début et à la fin de la résonance, et graves écartés, en hertz. */
const CLARTE_DEBUT = 5200;
const CLARTE_FIN = 900;
const GRAVES_ECARTES = 170;

/** Les réglages bougent si lentement qu'il suffit de les recalculer de temps en temps. */
const BLOC = 32;

/** Part du chemin fait par un filtre du premier ordre à chaque échantillon. */
function pasDeFiltre(coupure: number, echantillonnage: number): number {
  return 1 - Math.exp((-2 * Math.PI * coupure) / echantillonnage);
}

/**
 * Réponse impulsionnelle d'un petit salon tapissé, calculée au démarrage : un bruit qui s'éteint, dont
 * les aigus meurent les premiers. Un canal par oreille, tirés séparément.
 */
export function calculerReponse(
  { duree, graine }: Salle,
  echantillonnage: number,
): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const hasard = new Hasard(graine);
  const taille = Math.round(duree * echantillonnage);
  const pasGrave = pasDeFiltre(GRAVES_ECARTES, echantillonnage);

  function calculerCanal(): Float32Array<ArrayBuffer> {
    const signal = new Float32Array(taille);
    let lisse = 0;
    let grave = 0;
    for (let bloc = 0; bloc < taille; bloc += BLOC) {
      const t = bloc / echantillonnage;
      const coupure = CLARTE_FIN + (CLARTE_DEBUT - CLARTE_FIN) * Math.exp((-4 * t) / duree);
      const pas = pasDeFiltre(coupure, echantillonnage);
      const eclosion = 1 - Math.exp(-t / 0.008);
      const niveau = eclosion * 10 ** ((-2.8 * t) / duree) * Math.sqrt(1 - bloc / taille);
      for (let i = bloc; i < Math.min(bloc + BLOC, taille); i++) {
        lisse += pas * (2 * hasard.reel() - 1 - lisse);
        grave += pasGrave * (lisse - grave);
        signal[i] = (lisse - grave) * niveau;
      }
    }
    return signal;
  }

  return [calculerCanal(), calculerCanal()];
}
