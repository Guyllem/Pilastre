import type { Niveau } from '../../../jeu/niveaux.ts';
import type { Expression, Visage } from '../contrat.ts';
import { melanger } from '../geometrie.ts';
import { CARACTERES } from './caracteres.ts';

/** Chaque émotion part du visage au repos et le pousse dans une direction. */
const EXPRESSIONS: Readonly<Record<Expression, (repos: Visage) => Visage>> = {
  calme: (r) => ({ ...r }),
  joie: (r) => ({
    ...r,
    ouverture: 0.06,
    rire: 1,
    sourcils: r.sourcils * 0.5,
    courbe: 1,
    largeurBouche: melanger(r.largeurBouche, 1.15, 0.7),
    bouche: 0.7,
    rondeur: 0,
    joues: 1,
  }),
  surprise: (r) => ({
    ...r,
    ouverture: 1.3,
    rire: 0,
    sourcils: r.sourcils * 0.4 + 0.15,
    sourcilsVisibles: 1,
    courbe: 0,
    largeurBouche: 0.95,
    bouche: 0.95,
    rondeur: 1,
  }),
  choc: (r) => ({
    ...r,
    plisse: 1,
    sourcils: r.sourcils * 0.4 - 0.5,
    courbe: -0.7,
    largeurBouche: 0.9,
    bouche: 0.3,
    rondeur: 0.2,
  }),
  curiosite: (r) => ({
    ...r,
    ouverture: melanger(r.ouverture, 1.2, 0.75),
    rire: 0,
    sourcils: r.sourcils * 0.5 + 0.1,
    sourcilsVisibles: 1,
    courbe: 0.4,
    largeurBouche: 0.6,
    bouche: 0.32,
    rondeur: 1,
  }),
  inquietude: (r) => ({
    ...r,
    ouverture: melanger(r.ouverture, 1.05, 0.8),
    rire: 0,
    sourcils: r.sourcils * 0.3 + 0.8,
    sourcilsVisibles: 1,
    courbe: -0.75,
    largeurBouche: 0.8,
    bouche: 0,
    rondeur: 0,
    joues: r.joues * 0.5,
    goutte: 0.35,
  }),
  panique: (r) => ({
    ...r,
    ouverture: 1.25,
    rire: 0,
    sourcils: r.sourcils * 0.25 + 0.85,
    sourcilsVisibles: 1,
    courbe: -0.9,
    largeurBouche: 1.15,
    bouche: 0.9,
    rondeur: 0.25,
    joues: r.joues * 0.3,
    goutte: 1,
    tremblement: 1,
  }),
  sommeil: (r) => ({
    ...r,
    ouverture: 0,
    rire: -1,
    sourcils: r.sourcils * 0.4,
    sourcilsVisibles: r.sourcilsVisibles * 0.5,
    courbe: r.courbe * 0.4 + 0.2,
    largeurBouche: 0.55,
    bouche: 0.16,
    rondeur: 0.9,
  }),
};

/** Compose le visage d'un astre : son caractère, poussé par l'émotion du moment. */
export function visagePour(niveau: Niveau, expression: Expression): Visage {
  const { repos, accents } = CARACTERES[niveau];
  return { ...EXPRESSIONS[expression](repos), ...accents[expression] };
}
