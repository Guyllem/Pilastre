/** Générateur pseudo-aléatoire (mulberry32) dont l'état tient en un entier, donc en une sauvegarde. */
export class Hasard {
  #etat: number;

  constructor(graine: number) {
    this.#etat = graine >>> 0;
  }

  /** État à sauvegarder ; `new Hasard(etat)` reprend la suite exactement au même point. */
  get etat(): number {
    return this.#etat;
  }

  /** Nombre dans [0, 1[. */
  reel(): number {
    this.#etat = (this.#etat + 0x6d2b79f5) >>> 0;
    let t = this.#etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entier de 0 à `n` exclu. */
  entier(n: number): number {
    return Math.floor(this.reel() * n);
  }
}
