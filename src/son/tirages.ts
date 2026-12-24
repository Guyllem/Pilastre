import type { Hasard } from '../jeu/hasard.ts';

export function chance(hasard: Hasard, probabilite: number): boolean {
  return hasard.reel() < probabilite;
}

export function entre(hasard: Hasard, min: number, max: number): number {
  return min + (max - min) * hasard.reel();
}

export function parmi<T>(hasard: Hasard, choix: readonly T[]): T {
  return choix[hasard.entier(choix.length)]!;
}

/** Tirage sans remise : chaque élément sort une fois par tour, et jamais deux fois de suite. */
export function creerPioche<T>(hasard: Hasard, choix: readonly T[]): () => T {
  let reste: T[] = [];
  let dernier: T | undefined;
  return () => {
    const nouveauTour = reste.length === 0;
    if (nouveauTour) reste = [...choix];
    let rang = hasard.entier(reste.length);
    if (nouveauTour && reste[rang] === dernier) rang = (rang + 1) % reste.length;
    dernier = reste.splice(rang, 1)[0]!;
    return dernier;
  };
}
