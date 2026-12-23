import { ENCRES } from '../rendu/encres.ts';

/** Icônes dessinées pour le jeu : aplats d'encre et trait nuit, comme les astres. */
const { nuit, papier, vermillon, orange, jaune, bleu, ciel, brun } = ENCRES;

const svg = (contenu: string): string => `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${contenu}</svg>`;

export const ICONES = {
  meteorite: svg(`
    <path d="M17 24 41 4c1 8-3 17-10 24z" fill="${vermillon}"/>
    <path d="M18 27 37 9c0 7-3 13-8 18z" fill="${orange}"/>
    <path d="M20 28 32 16c0 5-2 9-5 12z" fill="${jaune}"/>
    <path d="m8 25 7-5 8 1 6 6 1 8-6 8-9 1-8-4-3-8z" fill="${brun}" stroke="${nuit}" stroke-width="2.4" stroke-linejoin="round"/>
    <g fill="${nuit}"><circle cx="14" cy="28" r="2.9"/><circle cx="22" cy="35" r="2.3"/><circle cx="14" cy="38" r="1.6"/></g>
    <path d="m9.5 25.5 5.5-3.8" stroke="${papier}" stroke-width="1.8" stroke-linecap="round" fill="none"/>`),

  etoile: svg(`
    <path d="M27 24C20 32 12 38 3 42" stroke="${vermillon}" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M27 24c-5 6-10 10-16 13" stroke="${orange}" stroke-width="4.6" stroke-linecap="round" fill="none"/>
    <path d="m31 4 3.7 8.3 9 .9-6.8 6 2 8.9-7.9-4.6-7.9 4.6 2-8.9-6.8-6 9-.9z" fill="${jaune}" stroke="${nuit}" stroke-width="5.4" stroke-linejoin="round"/>
    <path d="m31 4 3.7 8.3 9 .9-6.8 6 2 8.9-7.9-4.6-7.9 4.6 2-8.9-6.8-6 9-.9z" fill="${jaune}" stroke="${jaune}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="m26.5 14.5-4 .5" stroke="${papier}" stroke-width="2" stroke-linecap="round" fill="none"/>`),

  onde: svg(`
    <g fill="none" stroke-linecap="butt">
      <circle cx="24" cy="24" r="21" stroke="${bleu}" stroke-width="3" stroke-dasharray="7 4"/>
      <circle cx="24" cy="24" r="14.5" stroke="${ciel}" stroke-width="3.4" stroke-dasharray="9 3.6"/>
    </g>
    <path d="M24 16.5a7.5 7.5 0 0 1 0 15 3.75 3.75 0 0 1 0-7.5 3.75 3.75 0 0 0 0-7.5z" fill="${papier}"/>
    <path d="M24 31.5a7.5 7.5 0 0 1 0-15 3.75 3.75 0 0 1 0 7.5 3.75 3.75 0 0 0 0 7.5z" fill="${vermillon}"/>`),

  supernova: svg(`
    <path d="m24 0 4.7 12.6L41 7l-5.6 12.3L48 24l-12.6 4.7L41 41l-12.3-5.6L24 48l-4.7-12.6L7 41l5.6-12.3L0 24l12.6-4.7L7 7l12.3 5.6z" fill="${vermillon}"/>
    <path d="m24 6 3.6 9.4L37 11.2l-4.2 9.2L42 24l-9.2 3.6L37 36.8l-9.4-4.2L24 42l-3.6-9.4-9.4 4.2 4.2-9.2L6 24l9.2-3.6L11 11.2l9.4 4.2z" fill="${orange}"/>
    <path d="m24 11.5 2.7 6.8 7-2.9-3 6.7 6.8 1.9-6.8 2.7 3 6.7-7-2.9-2.7 6.8-2.7-6.8-7 2.9 3-6.7-6.8-2.7 6.8-1.9-3-6.7 7 2.9z" fill="${jaune}"/>
    <circle cx="24" cy="24" r="4.2" fill="${papier}"/>`),

  pause: svg(`<path d="m12 9 8.5-.6.4 31.2-8.7.4zM27.5 8.6l8.5.4-.3 30.8-8.6-.4z" fill="currentColor"/>`),
  fermer: svg(`<path d="m9 14 5.5-5.4L24 18.5l9.7-9.8 5.4 5.5-9.7 9.7 9.8 9.7-5.5 5.5-9.7-9.8-9.7 9.7L8.9 33.5l9.7-9.6z" fill="currentColor"/>`),
  retour: svg(`<path d="M22.5 7 6 23.8l16.2 17 4.8-5.3-8.2-8.3 23-.3-.2-6.8-22.7.2 8.5-8.5z" fill="currentColor"/>`),
  souris: svg(`<path d="M24 5c8 0 13 5 13 12.5v13C37 38.5 32 43 24 43s-13-4.5-13-12.5v-13C11 10 16 5 24 5z" fill="none" stroke="currentColor" stroke-width="3.4"/><path d="M12.5 20.5h10V7C16 7.5 12.8 11.5 12.5 17z" fill="${jaune}"/><path d="M11 21.5h26M23.5 6v15" stroke="currentColor" stroke-width="3" fill="none"/>`),
} as const;

/** Une allumette, pour compter les objets : neuve, ou place vide. */
export const ALLUMETTE = `<svg viewBox="0 0 12 40" aria-hidden="true" focusable="false">
  <path class="allumette-bois" d="M4.3 13h3.4l.3 25.5-4 .2z"/>
  <path class="allumette-tete" d="M6 1.5c2.6 0 4.2 3 4.2 6.5S8.6 15 6 15s-4.2-3.5-4.2-7S3.4 1.5 6 1.5z"/>
</svg>`;
