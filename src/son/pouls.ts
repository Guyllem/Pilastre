import { battement } from './dynamique.ts';

export interface Pouls {
  avancer(instant: number, tension: number): void;
}

/** Secondes programmées d'avance : peu, pour que le pouls colle à la tension. */
const HORIZON = 0.2;

/** Bat la mesure du danger : rien dans le calme, puis des coups de plus en plus rapprochés. */
export function creerPouls(battre: (instant: number, force: number) => void): Pouls {
  let prochain = -Infinity;
  return {
    avancer(instant, tension) {
      const { force, periode } = battement(tension);
      if (force === 0) return;
      if (prochain < instant) prochain = instant + 0.03;
      while (prochain < instant + HORIZON) {
        battre(prochain, force);
        prochain += periode;
      }
    },
  };
}
