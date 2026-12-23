/**
 * Fait jouer des joueurs simulés, sans affichage, pour régler la difficulté et les paliers d'objets.
 *
 *   node outils/equilibrage.ts [parties par profil]
 */
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { HAUTEUR, LARGEUR } from '../src/jeu/constantes.ts';
import { Hasard } from '../src/jeu/hasard.ts';
import { fiche, type Niveau } from '../src/jeu/niveaux.ts';
import { Partie } from '../src/jeu/partie.ts';

interface Profil {
  nom: string;
  /** Écart-type de l'imprécision de visée, en unités du monde. */
  tremblement: number;
  /** Probabilité de lâcher sans réfléchir. */
  distraction: number;
  /** Temps entre deux lâchers, en secondes. */
  rythme: number;
}

const PROFILS: readonly Profil[] = [
  { nom: 'débutant', tremblement: 0.45, distraction: 0.3, rythme: 0.9 },
  { nom: 'habitué', tremblement: 0.18, distraction: 0.08, rythme: 1.1 },
  { nom: 'appliqué', tremblement: 0.05, distraction: 0, rythme: 1.4 },
];

const LACHERS_MAX = 1200;

interface Resultat {
  profil: number;
  score: number;
  lachers: number;
  minutes: number;
  plusGrand: Niveau;
  utilises: number;
  gagnes: number;
  fusionsParOnde: number[];
}

/** Astre que toucherait en premier un astre de `niveau` lâché en `x`, et hauteur de ce contact. */
function atterrissage(partie: Partie, niveau: Niveau, x: number): { y: number; touche: Niveau | null } {
  const { rayon } = fiche(niveau);
  let y = HAUTEUR - rayon;
  let touche: Niveau | null = null;
  for (const a of partie.astres) {
    const somme = a.rayon + rayon;
    const dx = a.x - x;
    if (Math.abs(dx) >= somme) continue;
    const contact = a.y - Math.sqrt(somme * somme - dx * dx);
    if (contact < y) {
      y = contact;
      touche = a.niveau;
    }
  }
  return { y, touche };
}

function choisir(partie: Partie, profil: Profil, hasard: Hasard): number {
  const niveau = partie.courant!;
  const { rayon } = fiche(niveau);
  if (hasard.reel() < profil.distraction) return hasard.reel() * LARGEUR;
  let meilleur = LARGEUR / 2;
  let meilleureNote = -Infinity;
  for (let x = rayon; x <= LARGEUR - rayon; x += 0.3) {
    const { y, touche } = atterrissage(partie, niveau, x);
    let note = y * 0.7;
    if (touche === niveau) note += 9;
    else if (touche !== null && touche === niveau + 1) note += 2.5;
    else if (touche !== null && touche < niveau) note -= 2;
    if (note > meilleureNote) {
      meilleureNote = note;
      meilleur = x;
    }
  }
  const alea = Math.sqrt(-2 * Math.log(1 - hasard.reel())) * Math.cos(2 * Math.PI * hasard.reel());
  return meilleur + alea * profil.tremblement;
}

/** Se sert d'un objet quand la pile touche la limite ; rend vrai si c'était l'onde. */
function secourir(partie: Partie): boolean {
  if (partie.proximite < 1) return false;
  if (partie.utiliserOnde()) return true;
  const hauts = [...partie.astres].sort((a, b) => a.y - a.rayon - (b.y - b.rayon));
  if (!partie.utiliserMeteorite(hauts[0]!.id)) {
    const jumeau = hauts.find((a) => hauts.some((b) => b.niveau === a.niveau + 1 && Math.hypot(a.x - b.x, a.y - b.y) < a.rayon + b.rayon + 0.2));
    partie.utiliserEtoile((jumeau ?? hauts[0]!).id);
  }
  return false;
}

function jouer(profil: number, graine: number): Resultat {
  const partie = Partie.nouvelle(graine);
  const hasard = new Hasard(graine ^ 0x5bd1e995);
  const { rythme } = PROFILS[profil]!;
  const fusionsParOnde: number[] = [];
  let gagnes = 0;
  let suivie = 0;
  while (!partie.finie && partie.bilan.lachers < LACHERS_MAX) {
    if (partie.courant !== null) {
      partie.viser(choisir(partie, PROFILS[profil]!, hasard));
      partie.lacher();
    }
    if (secourir(partie)) {
      fusionsParOnde.push(0);
      suivie = 3;
    }
    for (let t = 0; t < rythme && !partie.finie; t += 1 / 30) {
      partie.avancer(1 / 30);
      suivie -= 1 / 30;
      for (const e of partie.prendreEvenements()) {
        if (e.type === 'objetGagne') gagnes++;
        if (e.type === 'fusion' && suivie > 0) fusionsParOnde[fusionsParOnde.length - 1]!++;
      }
    }
  }
  const { lachers, duree, plusGrand, objetsUtilises } = partie.bilan;
  return { profil, score: partie.score, lachers, minutes: duree / 60, plusGrand, utilises: objetsUtilises, gagnes, fusionsParOnde };
}

const quantile = (valeurs: readonly number[], q: number) =>
  [...valeurs].sort((a, b) => a - b)[Math.min(valeurs.length - 1, Math.floor(q * valeurs.length))] ?? 0;
const moyenne = (valeurs: readonly number[]) => valeurs.reduce((s, v) => s + v, 0) / Math.max(1, valeurs.length);

if (isMainThread) {
  const parties = Number(process.argv[2] ?? 20);
  const taches = PROFILS.flatMap((_, profil) => Array.from({ length: parties }, (_v, i) => [profil, 1000 + i * 7919] as const));
  const resultats: Resultat[] = [];
  await Promise.all(
    Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => {
      const ouvrier = new Worker(fileURLToPath(import.meta.url), { workerData: 'ouvrier' });
      for (let tache = taches.shift(); tache; tache = taches.shift()) {
        ouvrier.postMessage(tache);
        resultats.push(await new Promise<Resultat>((ok, ko) => ouvrier.once('message', ok).once('error', ko)));
        ouvrier.removeAllListeners('error');
      }
      await ouvrier.terminate();
    }),
  );
  console.table(
    Object.fromEntries(
      PROFILS.map(({ nom }, i) => {
        const r = resultats.filter((x) => x.profil === i);
        const scores = r.map((x) => x.score);
        return [
          nom,
          {
            'score p10': quantile(scores, 0.1),
            médiane: quantile(scores, 0.5),
            p90: quantile(scores, 0.9),
            lâchers: Math.round(moyenne(r.map((x) => x.lachers))),
            minutes: +moyenne(r.map((x) => x.minutes)).toFixed(1),
            'plus grand (médiane)': fiche(quantile(r.map((x) => x.plusGrand), 0.5) as Niveau).nom,
            'objets gagnés': +moyenne(r.map((x) => x.gagnes)).toFixed(1),
            'objets utilisés': +moyenne(r.map((x) => x.utilises)).toFixed(1),
            'fusions par onde': +moyenne(r.flatMap((x) => x.fusionsParOnde)).toFixed(1),
          },
        ];
      }),
    ),
  );
} else if (workerData === 'ouvrier') {
  parentPort!.on('message', ([profil, graine]: [number, number]) => parentPort!.postMessage(jouer(profil, graine)));
}
