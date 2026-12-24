import { Hasard } from '../jeu/hasard.ts';
import { ENCRES } from './encres.ts';

const COTE = 640;

/**
 * Imprime le ciel : un aplat d'encre nuit, à peine irrégulier, dont les piqûres laissent voir le
 * papier. Ces petits défauts d'encrage sont les étoiles. Rend l'adresse d'une image à répéter.
 */
export function imprimerLeCiel(): string {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = COTE;
  const ctx = canvas.getContext('2d')!;
  const hasard = new Hasard(1962);
  ctx.fillStyle = ENCRES.nuit;
  ctx.fillRect(0, 0, COTE, COTE);

  const image = ctx.getImageData(0, 0, COTE, COTE);
  for (let i = 0; i < image.data.length; i += 4) {
    const grain = (hasard.reel() - 0.5) * 5;
    for (let c = 0; c < 3; c++) image.data[i + c] = image.data[i + c]! + grain;
  }
  ctx.putImageData(image, 0, 0);

  ctx.fillStyle = ENCRES.papier;
  for (let i = 0; i < 74; i++) {
    const rayon = 0.4 + hasard.reel() ** 5 * 1.5;
    ctx.globalAlpha = 0.16 + hasard.reel() * 0.42;
    ctx.beginPath();
    ctx.ellipse(hasard.reel() * COTE, hasard.reel() * COTE, rayon, rayon * (0.7 + hasard.reel() * 0.3), hasard.reel() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas.toDataURL('image/png');
}
