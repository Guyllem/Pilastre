/** Mesures d'un son qu'on ne peut pas écouter : niveaux, couleur, fin et accidents. */
export interface Mesures {
  readonly creteDb: number;
  /** Niveau moyen entre le début et le dernier instant audible (-60 dBFS). */
  readonly rmsDb: number;
  /** Sonie maximale sur 400 ms, en LUFS (ITU-R BS.1770). */
  readonly sonieMax: number;
  readonly centroideHz: number;
  /** Part de l'énergie au-dessus de 5 kHz et en dessous de 80 Hz, de 0 à 1. */
  readonly partAigue: number;
  readonly partGrave: number;
  readonly duree: number;
  readonly dernierEchantillon: number;
  /** Plus grand saut entre deux échantillons, rapporté à la crête : un clic s'approche de 1. */
  readonly saut: number;
}

const TAILLE = 4096;
const COSINUS = Float64Array.from({ length: TAILLE / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / TAILLE));
const SINUS = Float64Array.from({ length: TAILLE / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / TAILLE));

export function decibels(amplitude: number): number {
  return 20 * Math.log10(Math.max(amplitude, 1e-7));
}

/** Transformée de Fourier rapide, sur place, pour des tableaux de `TAILLE` valeurs. */
function transformer(reel: Float64Array, imaginaire: Float64Array): void {
  const n = TAILLE;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [reel[i], reel[j]] = [reel[j]!, reel[i]!];
      [imaginaire[i], imaginaire[j]] = [imaginaire[j]!, imaginaire[i]!];
    }
  }
  for (let taille = 2; taille <= n; taille <<= 1) {
    for (let debut = 0; debut < n; debut += taille) {
      for (let k = 0; k < taille / 2; k++) {
        const a = debut + k;
        const b = a + taille / 2;
        const cos = COSINUS[(k * n) / taille]!;
        const sin = SINUS[(k * n) / taille]!;
        const x = reel[b]! * cos - imaginaire[b]! * sin;
        const y = reel[b]! * sin + imaginaire[b]! * cos;
        reel[b] = reel[a]! - x;
        imaginaire[b] = imaginaire[a]! - y;
        reel[a] = reel[a]! + x;
        imaginaire[a] = imaginaire[a]! + y;
      }
    }
  }
}

/** Spectres de puissance successifs d'un signal, `pas` échantillons entre deux fenêtres. */
export function spectres(signal: Float32Array, pas: number): Float64Array[] {
  const fenetre = Float64Array.from({ length: TAILLE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / TAILLE));
  const resultat: Float64Array[] = [];
  for (let debut = -TAILLE / 2; debut < signal.length; debut += pas) {
    const reel = Float64Array.from(fenetre, (poids, i) => poids * (signal[debut + i] ?? 0));
    const imaginaire = new Float64Array(TAILLE);
    transformer(reel, imaginaire);
    resultat.push(Float64Array.from({ length: TAILLE / 2 }, (_, i) => reel[i]! ** 2 + imaginaire[i]! ** 2));
  }
  return resultat;
}

/** Filtre du second ordre, coefficients normalisés. */
function filtrer(signal: Float32Array, b: readonly number[], a: readonly number[]): Float32Array {
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return signal.map((x) => {
    const y = b[0]! * x + b[1]! * x1 + b[2]! * x2 - a[0]! * y1 - a[1]! * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  });
}

/** Sonie maximale sur des fenêtres de 400 ms ; les coefficients valent pour 48 kHz. */
function sonieMaximale(canaux: readonly Float32Array[], echantillonnage: number): number {
  const ponderes = canaux.map((canal) =>
    filtrer(
      filtrer(canal, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]),
      [1, -2, 1],
      [-1.99004745483398, 0.99007225036621],
    ),
  );
  const taille = Math.round(0.4 * echantillonnage);
  let maximum = 0;
  for (let debut = 0; debut < ponderes[0]!.length; debut += taille / 4) {
    const puissance = ponderes.reduce((somme, canal) => {
      const bloc = canal.subarray(debut, debut + taille);
      return somme + bloc.reduce((total, x) => total + x * x, 0) / taille;
    }, 0);
    maximum = Math.max(maximum, puissance);
  }
  return -0.691 + 10 * Math.log10(Math.max(maximum, 1e-12));
}

export function mesurer(canaux: readonly Float32Array[], echantillonnage: number): Mesures {
  let crete = 0;
  let saut = 0;
  let fin = 0;
  for (const canal of canaux) {
    for (let i = 0; i < canal.length; i++) {
      const amplitude = Math.abs(canal[i]!);
      if (amplitude > crete) crete = amplitude;
      if (amplitude > 0.001 && i > fin) fin = i;
      const ecart = Math.abs(canal[i]! - (canal[i - 1] ?? 0));
      if (ecart > saut) saut = ecart;
    }
  }
  const actif = Math.max(1, fin);
  const energie = canaux.reduce(
    (somme, canal) => somme + canal.subarray(0, actif).reduce((total, x) => total + x * x, 0),
    0,
  );
  const moyen = new Float64Array(TAILLE / 2);
  for (const canal of canaux) {
    for (const spectre of spectres(canal, TAILLE / 2)) spectre.forEach((puissance, i) => (moyen[i]! += puissance));
  }
  const hertz = (rang: number): number => (rang * echantillonnage) / TAILLE;
  const partDe = (garder: (f: number) => boolean): number =>
    moyen.reduce((somme, puissance, i) => somme + (garder(hertz(i)) ? puissance : 0), 0);
  const total = partDe(() => true) || 1;

  return {
    creteDb: decibels(crete),
    rmsDb: decibels(Math.sqrt(energie / (canaux.length * actif))),
    sonieMax: sonieMaximale(canaux, echantillonnage),
    centroideHz: moyen.reduce((somme, puissance, i) => somme + puissance * hertz(i), 0) / total,
    partAigue: partDe((f) => f > 5000) / total,
    partGrave: partDe((f) => f < 80) / total,
    duree: fin / echantillonnage,
    dernierEchantillon: Math.max(...canaux.map((canal) => Math.abs(canal.at(-1)!))),
    saut: saut / Math.max(crete, 1e-7),
  };
}

/** Fichier WAV PCM 16 bits. */
export function encoderWav(canaux: readonly Float32Array[], echantillonnage: number): Uint8Array {
  const nombre = canaux.length;
  const longueur = canaux[0]!.length;
  const donnees = new DataView(new ArrayBuffer(44 + longueur * nombre * 2));
  const texte = (position: number, valeur: string): void =>
    [...valeur].forEach((lettre, i) => donnees.setUint8(position + i, lettre.charCodeAt(0)));
  texte(0, 'RIFF');
  donnees.setUint32(4, 36 + longueur * nombre * 2, true);
  texte(8, 'WAVEfmt ');
  donnees.setUint32(16, 16, true);
  donnees.setUint16(20, 1, true);
  donnees.setUint16(22, nombre, true);
  donnees.setUint32(24, echantillonnage, true);
  donnees.setUint32(28, echantillonnage * nombre * 2, true);
  donnees.setUint16(32, nombre * 2, true);
  donnees.setUint16(34, 16, true);
  texte(36, 'data');
  donnees.setUint32(40, longueur * nombre * 2, true);
  for (let i = 0; i < longueur; i++) {
    for (let canal = 0; canal < nombre; canal++) {
      const valeur = Math.max(-1, Math.min(1, canaux[canal]![i]!));
      donnees.setInt16(44 + (i * nombre + canal) * 2, Math.round(valeur * 32767), true);
    }
  }
  return new Uint8Array(donnees.buffer);
}
