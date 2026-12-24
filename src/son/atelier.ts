import type { Hasard } from '../jeu/hasard.ts';

export type Timbre = 'corde' | 'orgue' | 'ondes';

/** Dosage des harmoniques de chaque timbre : très peu d'aigus, pour ne jamais percer. */
const HARMONIQUES: Readonly<Record<Timbre, readonly number[]>> = {
  corde: [1, 0.52, 0.3, 0.15, 0.07, 0.03],
  orgue: [1, 0.36, 0.12, 0.08, 0, 0.02],
  ondes: [1, 0.24, 0.1, 0.03],
};

const DUREE_DU_BRUIT = 2;

/** Ce que partagent toutes les voix : le contexte, les matières premières et la liste de celles qui sonnent. */
export interface Atelier {
  readonly ctx: BaseAudioContext;
  readonly hasard: Hasard;
  readonly bruit: AudioBuffer;
  readonly timbres: Readonly<Record<Timbre, PeriodicWave>>;
  /** Voix qui n'ont pas fini de sonner. */
  readonly voix: Set<Voix>;
}

export function creerAtelier(ctx: BaseAudioContext, hasard: Hasard): Atelier {
  const bruit = ctx.createBuffer(1, DUREE_DU_BRUIT * ctx.sampleRate, ctx.sampleRate);
  const echantillons = bruit.getChannelData(0);
  for (let i = 0; i < echantillons.length; i++) echantillons[i] = 2 * hasard.reel() - 1;

  const timbre = (nom: Timbre): PeriodicWave => {
    const sinus = Float32Array.from([0, ...HARMONIQUES[nom]]);
    return ctx.createPeriodicWave(new Float32Array(sinus.length), sinus);
  };
  return {
    ctx,
    hasard,
    bruit,
    timbres: { corde: timbre('corde'), orgue: timbre('orgue'), ondes: timbre('ondes') },
    voix: new Set(),
  };
}

/**
 * Une voix : des nœuds nés ensemble, débranchés ensemble dès que leur dernière source s'est tue.
 *
 * Leurs réglages de départ passent par les constructeurs. Posés après coup avec `value`, ils compteraient
 * comme un événement, et Chrome tairait toute la courbe qui le suit si elle partait en retard.
 */
export class Voix {
  readonly #atelier: Atelier;
  readonly #noeuds: AudioNode[] = [];
  #sources = 0;

  constructor(atelier: Atelier) {
    this.#atelier = atelier;
  }

  /** Un oscillateur sinusoïdal, ou chargé d'un timbre, qui sonne de `debut` à `fin`. */
  oscillateur(timbre: Timbre | 'sinus', frequence: number, debut: number, fin: number): OscillatorNode {
    const source = this.#atelier.ctx.createOscillator();
    if (timbre !== 'sinus') source.setPeriodicWave(this.#atelier.timbres[timbre]);
    source.frequency.setValueAtTime(frequence, debut);
    source.start(debut);
    return this.#suivre(source, fin);
  }

  /** Un bruit blanc, pris au hasard dans la réserve. */
  bruit(debut: number, fin: number): AudioBufferSourceNode {
    const source = this.#atelier.ctx.createBufferSource();
    source.buffer = this.#atelier.bruit;
    source.loop = true;
    source.start(debut, this.#atelier.hasard.reel() * DUREE_DU_BRUIT);
    return this.#suivre(source, fin);
  }

  /** Un gain, muet tant qu'aucune enveloppe ne l'ouvre. */
  gain(): GainNode {
    return this.#garder(new GainNode(this.#atelier.ctx, { gain: 0 }));
  }

  filtre(type: BiquadFilterType, frequence: number, q = 0.7): BiquadFilterNode {
    return this.#garder(new BiquadFilterNode(this.#atelier.ctx, { type, frequency: frequence, Q: q }));
  }

  /** Une place dans l'espace, de -1 (gauche) à 1 (droite). */
  place(position: number): StereoPannerNode {
    return this.#garder(new StereoPannerNode(this.#atelier.ctx, { pan: position }));
  }

  #garder<N extends AudioNode>(noeud: N): N {
    this.#noeuds.push(noeud);
    return noeud;
  }

  #suivre<S extends AudioScheduledSourceNode>(source: S, fin: number): S {
    source.stop(fin);
    source.onended = () => this.#perdreUneSource();
    if (this.#sources++ === 0) this.#atelier.voix.add(this);
    return this.#garder(source);
  }

  #perdreUneSource(): void {
    if (--this.#sources === 0) this.taire();
  }

  /** Débranche tout, même si une source sonnait encore. */
  taire(): void {
    for (const noeud of this.#noeuds) noeud.disconnect();
    this.#atelier.voix.delete(this);
  }
}

export interface Frappe {
  readonly instant: number;
  readonly crete: number;
  readonly attaque: number;
  /** Secondes pour s'éteindre de 60 dB. */
  readonly extinction: number;
  /** Secondes après l'attaque où un étouffoir se pose, si la note sonne encore. */
  readonly etouffoir?: number;
}

export interface Tenue {
  readonly instant: number;
  readonly niveau: number;
  readonly attaque: number;
  /** Secondes entre l'attaque et le début de l'extinction. */
  readonly duree: number;
  readonly relache: number;
}

const POSE_DE_L_ETOUFFOIR = 0.18;
const FERMETURE = 0.02;

/** Attaque arrondie puis extinction naturelle, jusqu'au zéro exact ; rend l'instant où tout s'est tu. */
export function frapper(param: AudioParam, frappe: Frappe): number {
  const { instant, crete, attaque, extinction, etouffoir = Infinity } = frappe;
  const sommet = instant + attaque;
  const plancher = crete * 0.001;
  let fin = sommet + extinction;
  param.setValueAtTime(0, instant);
  param.linearRampToValueAtTime(crete, sommet);
  if (etouffoir < extinction) {
    const pose = sommet + Math.max(0.01, etouffoir - attaque);
    param.exponentialRampToValueAtTime(crete * 10 ** ((-3 * (pose - sommet)) / extinction), pose);
    fin = pose + POSE_DE_L_ETOUFFOIR;
  }
  param.exponentialRampToValueAtTime(plancher, fin);
  param.linearRampToValueAtTime(0, fin + FERMETURE);
  return fin + FERMETURE;
}

/** Son tenu : il monte, reste, puis s'éteint jusqu'au zéro exact ; rend l'instant où tout s'est tu. */
export function soutenir(param: AudioParam, tenue: Tenue): number {
  const { instant, niveau, attaque, duree, relache } = tenue;
  const depart = instant + Math.max(duree, attaque);
  const fin = depart + relache;
  param.setValueAtTime(0, instant);
  param.linearRampToValueAtTime(niveau, instant + attaque);
  param.setValueAtTime(niveau, depart);
  param.exponentialRampToValueAtTime(niveau * 0.02, fin);
  param.linearRampToValueAtTime(0, fin + FERMETURE);
  return fin + FERMETURE;
}
