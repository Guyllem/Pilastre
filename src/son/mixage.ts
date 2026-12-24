import { creerEffacement, voile } from './dynamique.ts';
import type { Sorties } from './instruments.ts';
import type { Instrument } from './note.ts';
import { SALLES, calculerReponse, type Salle } from './reverberation.ts';

/** Les effets ont en plus une entrée sèche pour les chocs et une entrée lointaine pour les souffles. */
export type SortiesEffets = Sorties & { readonly choc: AudioNode; readonly souffle: AudioNode };

/** Gains des deux pistes, de 0 à 1. */
export interface Gains {
  readonly musique: number;
  readonly effets: number;
}

export interface Mixage {
  readonly musique: Sorties;
  readonly effets: SortiesEffets;
  /** Rejoignent un nouveau gain sans clic. */
  reglerMusique(gain: number, instant: number): void;
  reglerEffets(gain: number, instant: number): void;
  voiler(tension: number, instant: number): void;
  /** Efface un moment la musique derrière un grand effet. */
  effacerMusique(reste: number, instant: number, duree: number): void;
  /** Rideau général, à fermer avant de figer le contexte et à rouvrir ensuite. */
  ouvrir(instant: number): void;
  fermer(instant: number): void;
}

/** Durée d'un fondu de volume, et du rideau, en secondes. */
const FONDU = 0.12;
export const RIDEAU = 0.04;

/** Le limiteur relève de lui-même tout le signal (1,96 dB) ; ce gain ramène un son doux à son niveau d'origine. */
const COMPENSATION = 0.798;

/** Le plafond laisse le son intact jusqu'au premier niveau, et ne laisse rien passer au-delà du second. */
const PLAFOND_DOUX = 0.7;
const PLAFOND = 0.88;

/** Rampe qui repart toujours de la valeur en cours, même redirigée en plein mouvement. */
function creerRampe(param: AudioParam, valeurInitiale: number) {
  let depart = { valeur: valeurInitiale, instant: 0 };
  let arrivee = depart;
  param.value = valeurInitiale;
  return (cible: number, instant: number, duree: number): void => {
    const trajet = arrivee.instant - depart.instant;
    const avancee = trajet > 0 ? Math.min(1, (instant - depart.instant) / trajet) : 1;
    const valeur = depart.valeur + (arrivee.valeur - depart.valeur) * avancee;
    param.cancelScheduledValues(instant);
    param.setValueAtTime(valeur, instant);
    param.linearRampToValueAtTime(cible, instant + duree);
    depart = { valeur, instant };
    arrivee = { valeur: cible, instant: instant + duree };
  };
}

function courbeDuPlafond(): Float32Array<ArrayBuffer> {
  const marge = PLAFOND - PLAFOND_DOUX;
  return Float32Array.from({ length: 4097 }, (_, i) => {
    const x = (i - 2048) / 2048;
    const exces = Math.abs(x) - PLAFOND_DOUX;
    return exces <= 0 ? x : Math.sign(x) * (PLAFOND_DOUX + marge * Math.tanh(exces / marge));
  });
}

/** Place de chaque instrument dans une piste ; ce gain s'ajoute à son volume propre. */
type Dosage = Readonly<Record<Instrument, number>>;

const DOSAGE_MUSIQUE: Dosage = {
  vibraphone: 0.8,
  celesta: 0.7,
  feutre: 0.8,
  contrebasse: 0.5,
  orgue: 1.05,
  ondes: 0.5,
};

/** Les mêmes instruments, un pas devant ceux de la musique. */
const DOSAGE_EFFETS: Dosage = {
  vibraphone: 1.25,
  celesta: 1,
  feutre: 1.2,
  contrebasse: 0.9,
  orgue: 1,
  ondes: 0.6,
};

interface ReglagePiste {
  readonly dosage: Dosage;
  /** Profondeur du battement des volets du vibraphone, de 0 à 1. */
  readonly volets: number;
  readonly salle: Salle;
  readonly gain: number;
}

/** Une piste : des entrées par instrument, une petite salle, et un volume qui commande le tout. */
function creerPiste(ctx: BaseAudioContext, maitre: AudioNode, reglage: ReglagePiste) {
  const { dosage } = reglage;
  const somme = ctx.createGain();
  const salle = ctx.createConvolver();
  const volume = ctx.createGain();
  const canaux = calculerReponse(reglage.salle, ctx.sampleRate);
  const reponse = ctx.createBuffer(2, canaux[0].length, ctx.sampleRate);
  canaux.forEach((canal, i) => reponse.getChannelData(i).set(canal));
  salle.buffer = reponse;
  salle.connect(somme);
  volume.connect(maitre);

  /** Ouvre une entrée ; `envoi` dose ce qui part dans la salle, `coupure` arrondit le timbre. */
  function entree(niveau: number, envoi: number, coupure?: number, position?: number): GainNode {
    const tranche = ctx.createGain();
    tranche.gain.value = niveau;
    let sortie: AudioNode = tranche;
    if (coupure !== undefined) {
      const couleur = ctx.createBiquadFilter();
      couleur.type = 'lowpass';
      couleur.frequency.value = coupure;
      couleur.Q.value = 0.5;
      sortie = sortie.connect(couleur);
    }
    if (position !== undefined) {
      const place = ctx.createStereoPanner();
      place.pan.value = position;
      sortie = sortie.connect(place);
    }
    const depart = ctx.createGain();
    depart.gain.value = envoi;
    sortie.connect(somme);
    sortie.connect(depart).connect(salle);
    return tranche;
  }

  /** Le moteur du vibraphone : ses volets tournent et font respirer toutes ses notes ensemble. */
  function faireTourner(tranche: GainNode): GainNode {
    const volets = ctx.createOscillator();
    const profondeur = ctx.createGain();
    volets.frequency.value = 4.3;
    profondeur.gain.value = reglage.volets * tranche.gain.value;
    volets.connect(profondeur).connect(tranche.gain);
    volets.start();
    return tranche;
  }

  const instruments: Sorties = {
    vibraphone: faireTourner(entree(dosage.vibraphone, 0.32)),
    celesta: entree(dosage.celesta, 0.45, 4200),
    feutre: entree(dosage.feutre, 0.25, 1600),
    contrebasse: entree(dosage.contrebasse, 0.08),
    orgue: [entree(dosage.orgue, 0.3, 1100, -0.5), entree(dosage.orgue, 0.3, 1100, 0.5)],
    ondes: entree(dosage.ondes, 1.6, 2200),
  };

  return { somme, volume, entree, instruments, regler: creerRampe(volume.gain, reglage.gain) };
}

/**
 * La table de mixage : deux pistes, chacune avec sa salle, puis un limiteur doux et un plafond.
 *
 * Le volume agit après la salle : à zéro, la piste se tait vraiment, résonance comprise.
 */
export function creerMixage(ctx: BaseAudioContext, gains: Gains): Mixage {
  const maitre = ctx.createGain();
  const limiteur = ctx.createDynamicsCompressor();
  limiteur.threshold.value = -6;
  limiteur.knee.value = 6;
  limiteur.ratio.value = 8;
  limiteur.attack.value = 0.004;
  limiteur.release.value = 0.22;
  const compensation = ctx.createGain();
  compensation.gain.value = COMPENSATION;
  const plafond = ctx.createWaveShaper();
  plafond.curve = courbeDuPlafond();
  const rideau = ctx.createGain();
  maitre.connect(limiteur).connect(compensation).connect(plafond).connect(rideau).connect(ctx.destination);

  const musique = creerPiste(ctx, maitre, {
    dosage: DOSAGE_MUSIQUE,
    volets: 0.2,
    salle: SALLES.musique,
    gain: gains.musique,
  });
  const passeHautMusique = ctx.createBiquadFilter();
  passeHautMusique.type = 'highpass';
  passeHautMusique.frequency.value = 60;
  const voileMusique = ctx.createBiquadFilter();
  voileMusique.type = 'lowpass';
  voileMusique.Q.value = 0.5;
  voileMusique.frequency.value = voile(0).frequence;
  const retrait = ctx.createGain();
  const effacement = ctx.createGain();
  musique.somme
    .connect(passeHautMusique)
    .connect(voileMusique)
    .connect(retrait)
    .connect(effacement)
    .connect(musique.volume);

  const effets = creerPiste(ctx, maitre, {
    dosage: DOSAGE_EFFETS,
    volets: 0.1,
    salle: SALLES.effets,
    gain: gains.effets,
  });
  const passeHautEffets = ctx.createBiquadFilter();
  passeHautEffets.type = 'highpass';
  passeHautEffets.frequency.value = 38;
  const douceur = ctx.createBiquadFilter();
  douceur.type = 'lowpass';
  douceur.Q.value = 0.5;
  douceur.frequency.value = 5200;
  effets.somme.connect(passeHautEffets).connect(douceur).connect(effets.volume);

  const bougerRideau = creerRampe(rideau.gain, 1);
  const effacer = creerEffacement();
  let tensionVoilee = 0;

  return {
    musique: musique.instruments,
    effets: { ...effets.instruments, choc: effets.entree(1, 0.1), souffle: effets.entree(1, 0.4) },
    reglerMusique: (gain, instant) => musique.regler(gain, instant, FONDU),
    reglerEffets: (gain, instant) => effets.regler(gain, instant, FONDU),
    voiler(tension, instant) {
      if (Math.abs(tension - tensionVoilee) < 0.002) return;
      tensionVoilee = tension;
      const { frequence, volume } = voile(tension);
      voileMusique.frequency.setTargetAtTime(frequence, instant, 0.12);
      retrait.gain.setTargetAtTime(volume, instant, 0.12);
    },
    effacerMusique(reste, instant, duree) {
      const effet = effacer(reste, instant, duree);
      effacement.gain.cancelScheduledValues(instant);
      effacement.gain.setTargetAtTime(effet.reste, instant, 0.09);
      effacement.gain.setTargetAtTime(1, effet.fin, 0.9);
    },
    ouvrir: (instant) => bougerRideau(1, instant, FONDU),
    fermer: (instant) => bougerRideau(0, instant, RIDEAU),
  };
}
