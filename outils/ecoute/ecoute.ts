import { Hasard } from '../../src/jeu/hasard.ts';
import { REGLAGES_PAR_DEFAUT } from '../../src/jeu/reglages.ts';
import { creerMoteurSon } from '../../src/son/moteur.ts';
import { creerOrchestre } from '../../src/son/orchestre.ts';
import { encoderWav, mesurer, spectres, type Mesures } from './analyse.ts';
import { SCENES, composerRafale } from './scenes.ts';

/** Page d'écoute, pilotée par outils/ecoute.mjs : rend chaque scène hors ligne, ou joue le moteur en direct. */

const ECHANTILLONNAGE = 48000;

/** Pas de l'horloge simulée, celui du minuteur du moteur. */
const PAS = 0.08;

interface Rendu {
  readonly mesures: Mesures;
  readonly wav: string;
  readonly image: string;
}

/**
 * Joue une scène hors ligne. Le rendu s'arrête à chaque battement du minuteur pour laisser le moteur
 * programmer la suite, comme en jeu : les nœuds naissent et meurent au même rythme. Le rideau tombe
 * juste avant la fin, comme lorsque le jeu suspend le son.
 */
async function interpreter(nom: string, graine: number): Promise<Float32Array[]> {
  const { duree, musique = 0, effets = 1, tension = () => 0, gestes = [] } = SCENES[nom]!;
  const ctx = new OfflineAudioContext(2, duree * ECHANTILLONNAGE, ECHANTILLONNAGE);
  const horloge = { maintenant: () => ctx.currentTime };
  const orchestre = creerOrchestre(ctx, horloge, new Hasard(graine), { musique, effets });

  const agenda = new Map<number, (() => void)[]>();
  const noter = (instant: number, action: () => void): void => {
    const quantum = Math.round((instant * ECHANTILLONNAGE) / 128);
    agenda.set(quantum, [...(agenda.get(quantum) ?? []), action]);
  };
  for (let t = 0; t < duree - PAS; t += PAS) {
    noter(t, () => {
      orchestre.tension(tension(t));
      orchestre.avancer();
    });
  }
  for (const [instant, effet] of gestes) noter(instant, () => orchestre.jouer(effet));
  noter(duree - 0.06, () => orchestre.fermerRideau());

  for (const [quantum, actions] of agenda) {
    const agir = (): void => actions.forEach((action) => action());
    if (quantum === 0) agir();
    else {
      void ctx.suspend((quantum * 128) / ECHANTILLONNAGE).then(() => {
        agir();
        return ctx.resume();
      });
    }
  }
  const rendu = await ctx.startRendering();
  return [rendu.getChannelData(0), rendu.getChannelData(1)];
}

function enBase64(octets: Uint8Array): string {
  let texte = '';
  for (let i = 0; i < octets.length; i += 32768) texte += String.fromCharCode(...octets.subarray(i, i + 32768));
  return btoa(texte);
}

/** Dessine l'enveloppe en décibels puis le spectrogramme, de 50 Hz à 12 kHz en échelle logarithmique. */
function dessiner(canaux: readonly Float32Array[], titre: string, secondes: number): string {
  const [largeur, hautNiveau, hautSpectre, marge] = [1400, 150, 620, 60];
  const canvas = document.querySelector<HTMLCanvasElement>('#image')!;
  canvas.width = largeur + marge;
  canvas.height = hautNiveau + hautSpectre + 40;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#10262b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = '12px Consolas';
  const signal = canaux[0]!.subarray(0, secondes * ECHANTILLONNAGE).map((x, i) => (x + canaux[1]![i]!) / 2);

  ctx.fillStyle = '#f5b52e';
  const parColonne = signal.length / largeur;
  for (let x = 0; x < largeur; x++) {
    const bloc = signal.subarray(x * parColonne, (x + 1) * parColonne);
    const crete = 20 * Math.log10(Math.max(1e-4, ...bloc.map(Math.abs)));
    const hauteur = hautNiveau * Math.max(0, 1 + crete / 60);
    ctx.fillRect(marge + x, hautNiveau - hauteur, 1, hauteur);
  }

  const suite = spectres(signal, Math.max(64, Math.floor(parColonne)));
  const image = ctx.createImageData(largeur, hautSpectre);
  const pixels = new Uint32Array(image.data.buffer);
  const [grave, aigu] = [50, 12000];
  for (let y = 0; y < hautSpectre; y++) {
    const f = grave * (aigu / grave) ** (1 - y / hautSpectre);
    const rang = (f / ECHANTILLONNAGE) * 4096;
    for (let x = 0; x < largeur; x++) {
      const spectre = suite[Math.min(suite.length - 1, Math.floor((x / largeur) * suite.length))]!;
      const bas = Math.floor(rang);
      const puissance = spectre[bas]! + (rang - bas) * (spectre[bas + 1]! - spectre[bas]!);
      const niveau = Math.min(1, Math.max(0, 1 + (10 * Math.log10(puissance + 1e-9) - 55) / 75));
      const [rouge, vert, bleu] = [16 + 239 * niveau, 38 + 190 * niveau * niveau, 43 + 120 * niveau ** 3];
      pixels[y * largeur + x] = (255 << 24) | (bleu << 16) | (vert << 8) | rouge;
    }
  }
  ctx.putImageData(image, marge, hautNiveau + 10);

  ctx.fillStyle = '#f4e7cb';
  for (const f of [55, 110, 220, 440, 880, 1760, 3520, 5000, 7040]) {
    const y = hautNiveau + 10 + hautSpectre * (1 - Math.log(f / grave) / Math.log(aigu / grave));
    ctx.fillText(String(f), 8, y + 4);
    ctx.fillRect(marge - 6, y, 6, 1);
  }
  for (const db of [0, -20, -40]) ctx.fillText(`${db} dB`, 8, (hautNiveau * -db) / 60 + 11);
  for (let i = 0; i <= 10; i++) {
    ctx.fillText(((secondes * i) / 10).toFixed(2), marge + (largeur * i) / 10 - 10, canvas.height - 10);
  }
  ctx.fillText(titre, marge + 8, 14);
  return canvas.toDataURL('image/png').split(',')[1]!;
}

async function rendre(nom: string, graine: number, avecImage: boolean): Promise<Rendu> {
  const canaux = await interpreter(nom, graine);
  const mesures = mesurer(canaux, ECHANTILLONNAGE);
  return {
    mesures,
    wav: enBase64(encoderWav(canaux, ECHANTILLONNAGE)),
    image: avecImage ? dessiner(canaux, nom, Math.min(SCENES[nom]!.duree, mesures.duree + 0.1)) : '',
  };
}

/**
 * Le vrai moteur, réveillé dès que le joueur appuie sur la page. Il est aussi appelé une fois trop tôt,
 * au chargement : il doit alors attendre, sans rien créer ni rien faire écrire dans la console.
 */
const moteur = creerMoteurSon();
moteur.reglerMusique(REGLAGES_PAR_DEFAUT.musique);
moteur.reglerEffets(REGLAGES_PAR_DEFAUT.effets);
moteur.reveiller();
document.addEventListener('pointerdown', () => {
  moteur.reveiller();
  moteur.jouer({ type: 'bouton' });
});

/** Lance deux cents effets en trois secondes. */
async function lancerRafale(): Promise<void> {
  for (const effet of composerRafale(200)) {
    moteur.jouer(effet);
    await new Promise((suite) => setTimeout(suite, 15));
  }
}

const ecoute = { scenes: Object.keys(SCENES), rendre, moteur, lancerRafale };

declare global {
  interface Window {
    ecoute: typeof ecoute;
  }
}

window.ecoute = ecoute;
document.documentElement.dataset.pret = 'oui';
