export type Instrument = 'vibraphone' | 'celesta' | 'feutre' | 'contrebasse' | 'orgue' | 'ondes';

/** Une note à jouer, dans la musique comme dans un effet. */
export interface Note {
  readonly instrument: Instrument;
  /** Seconde de l'attaque, comptée depuis le début de la mesure ou de l'effet. */
  readonly instant: number;
  /** Secondes avant que la main n'étouffe la note ; elle peut s'éteindre seule avant. */
  readonly duree: number;
  readonly hauteur: number;
  /** Force du geste, de 0 à 1 : elle règle le volume et la clarté du timbre. */
  readonly intensite: number;
  /** Hauteur d'où glisse la note, pour les ondes Martenot. */
  readonly depuis?: number;
}
