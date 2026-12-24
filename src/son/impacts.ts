export interface ImpactAdmis {
  /** Moment où l'impact doit sonner, un peu après la demande si la place est prise. */
  readonly instant: number;
  readonly force: number;
}

export interface LimiteurImpacts {
  /** Donne sa place à un impact, ou `null` s'il doit passer inaperçu. */
  admettre(instant: number, force: number): ImpactAdmis | null;
}

/** En dessous, les astres se frôlent. */
const FORCE_MIN = 0.04;

/** Plus serrés que cela, les impacts crépiteraient ; à intervalle fixe, ils bourdonneraient. */
const ECART = 0.03;
const DESORDRE = 0.02;
const NOMBRE_D_OR = 0.618034;

/** Un impact peut attendre sa place d'autant plus longtemps qu'il est fort. */
const ATTENTE_MIN = 0.02;
const ATTENTE_PAR_FORCE = 0.07;

/** Une série de chocs retient les suivants ; secondes que met l'oreille à s'en reposer. */
const RETENUE = 8;
const REPOS = 0.12;

/**
 * Trie les impacts d'une pile qui s'écroule.
 *
 * Jamais deux au même instant : chacun attend son tour et retient les suivants. Une grêle de chocs reste
 * un froissement de papier, sans jamais saturer.
 */
export function creerLimiteurImpacts(): LimiteurImpacts {
  let dernier = -Infinity;
  let charge = 0;
  let rang = 0;

  return {
    admettre(instant, force) {
      if (!(force >= FORCE_MIN)) return null;
      const place = Math.max(instant, dernier + ECART + DESORDRE * ((rang * NOMBRE_D_OR) % 1));
      if (place - instant > ATTENTE_MIN + ATTENTE_PAR_FORCE * force) return null;
      charge *= Math.exp(-(place - dernier) / REPOS);
      const retenue = force / Math.sqrt(1 + RETENUE * charge);
      charge += retenue * retenue;
      dernier = place;
      rang++;
      return { instant: place, force: retenue };
    },
  };
}
