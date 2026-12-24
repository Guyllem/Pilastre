import type { DessinAstres } from './contrat.ts';
import { dessinerArriere, dessinerCorps } from './corps.ts';
import { visagePour } from './visage/expressions.ts';

/** Onze astres d'étiquette : peu de formes, trois encres, et chacun son caractère. */
export const dessin: DessinAstres = { visagePour, dessinerArriere, dessinerCorps };
