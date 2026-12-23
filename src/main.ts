import { Application } from './application.ts';
import './ui/styles.css';

/** Au-delà de ce délai, on démarre avec les polices de secours plutôt que de faire attendre. */
const ATTENTE_DES_POLICES = 1500;

await Promise.race([
  Promise.all([document.fonts.load('20px Galindo'), document.fonts.load('500 16px "Kiwi Maru"')]),
  new Promise((suite) => setTimeout(suite, ATTENTE_DES_POLICES)),
]);

new Application(document.querySelector<HTMLCanvasElement>('#scene')!, document.querySelector<HTMLElement>('#jeu')!).demarrer();
