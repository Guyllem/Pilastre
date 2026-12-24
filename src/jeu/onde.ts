import { DUREE_ONDE } from './constantes.ts';

const AMPLITUDE_X = 0.3;
const AMPLITUDE_Y = 0.1;
const PULSATION = 2 * Math.PI * 2.5;

/**
 * Déplacement du conteneur pendant l'onde gravitationnelle, `t` secondes après son début.
 *
 * Le rendu déplace réellement le conteneur de cette valeur, et la physique en déduit la force
 * d'inertie : ce que l'on voit bouger est ce qui secoue les astres.
 */
export function deplacementOnde(t: number): { x: number; y: number } {
  if (t <= 0 || t >= DUREE_ONDE) return { x: 0, y: 0 };
  const enveloppe = Math.sin((Math.PI * t) / DUREE_ONDE) ** 2;
  return {
    x: AMPLITUDE_X * enveloppe * Math.sin(PULSATION * t),
    y: AMPLITUDE_Y * enveloppe * Math.sin(2 * PULSATION * t),
  };
}

/** Accélération ressentie par les astres dans le repère du conteneur. */
export function inertieOnde(t: number): { x: number; y: number } {
  const h = 1e-3;
  const avant = deplacementOnde(t - h);
  const ici = deplacementOnde(t);
  const apres = deplacementOnde(t + h);
  return {
    x: -(apres.x - 2 * ici.x + avant.x) / (h * h),
    y: -(apres.y - 2 * ici.y + avant.y) / (h * h),
  };
}
