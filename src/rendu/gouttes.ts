import type { Encre } from './encres.ts';
import { ENCRES } from './encres.ts';

interface Goutte {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rayon: number;
  encre: Encre;
  age: number;
  duree: number;
}

interface Eclaboussure {
  x: number;
  y: number;
  nombre: number;
  encres: readonly Encre[];
  /** Vitesse maximale, en unités du monde par seconde. */
  vitesse: number;
  /** Rayon maximal d'une goutte. */
  taille: number;
  /** Les gouttes naissent sur un cercle de ce rayon. */
  depart?: number;
  /** Direction et ouverture du jet, en radians ; tout autour par défaut. */
  direction?: number;
  ouverture?: number;
  duree?: number;
}

const GRAVITE = 17;
const FREIN = 2.2;
const NOMBRE_MAX = 420;

/** Gouttes d'encre projetées par les fusions, les objets et le grattoir. Elles rétrécissent sans pâlir. */
export class Gouttes {
  #gouttes: Goutte[] = [];

  get nombre(): number {
    return this.#gouttes.length;
  }

  projeter({
    x,
    y,
    nombre,
    encres,
    vitesse,
    taille,
    depart = 0,
    direction = 0,
    ouverture = Math.PI * 2,
    duree = 0.75,
  }: Eclaboussure): void {
    const place = Math.max(0, NOMBRE_MAX - this.#gouttes.length);
    for (let i = 0; i < Math.min(nombre, place); i++) {
      const angle = direction + (Math.random() - 0.5) * ouverture;
      const elan = vitesse * (0.35 + 0.65 * Math.random());
      this.#gouttes.push({
        x: x + Math.cos(angle) * depart,
        y: y + Math.sin(angle) * depart,
        vx: Math.cos(angle) * elan,
        vy: Math.sin(angle) * elan,
        rayon: taille * (0.35 + 0.65 * Math.random()),
        encre: encres[i % encres.length]!,
        age: 0,
        duree: duree * (0.6 + 0.4 * Math.random()),
      });
    }
  }

  vider(): void {
    this.#gouttes = [];
  }

  avancer(dt: number): void {
    const frein = Math.exp(-FREIN * dt);
    for (const goutte of this.#gouttes) {
      goutte.age += dt;
      goutte.vx *= frein;
      goutte.vy = goutte.vy * frein + GRAVITE * dt;
      goutte.x += goutte.vx * dt;
      goutte.y += goutte.vy * dt;
    }
    this.#gouttes = this.#gouttes.filter((goutte) => goutte.age < goutte.duree);
  }

  /** Dessine dans le repère du monde. Une goutte rapide s'étire dans le sens de sa course. */
  dessiner(ctx: CanvasRenderingContext2D): void {
    for (const { x, y, vx, vy, rayon, encre, age, duree } of this.#gouttes) {
      const r = rayon * (1 - (age / duree) ** 2);
      const etirement = Math.min(1.9, 1 + Math.hypot(vx, vy) * 0.055);
      ctx.fillStyle = ENCRES[encre];
      ctx.beginPath();
      ctx.ellipse(x, y, r * etirement, r / Math.sqrt(etirement), Math.atan2(vy, vx), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
