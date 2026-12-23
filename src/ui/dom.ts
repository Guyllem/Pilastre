type Enfant = Node | string | null | false;

interface Attributs {
  classe?: string;
  texte?: string;
  /** Contenu SVG ou HTML écrit par le jeu lui-même, jamais une donnée du joueur. */
  dessin?: string;
  sur?: Partial<{ [K in keyof HTMLElementEventMap]: (evenement: HTMLElementEventMap[K]) => void }>;
  [attribut: string]: unknown;
}

/** Crée un élément : `el('button', { classe: 'bouton', sur: { click } }, 'Jouer')`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  balise: K,
  { classe, texte, dessin, sur, ...attributs }: Attributs = {},
  ...enfants: Enfant[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(balise);
  if (classe) element.className = classe;
  if (texte !== undefined) element.textContent = texte;
  if (dessin) element.innerHTML = dessin;
  for (const [nom, valeur] of Object.entries(attributs)) {
    if (valeur === true) element.setAttribute(nom, '');
    else if (valeur !== false && valeur !== undefined && valeur !== null) element.setAttribute(nom, String(valeur));
  }
  for (const [nom, reaction] of Object.entries(sur ?? {})) {
    element.addEventListener(nom, reaction as EventListener);
  }
  element.append(...enfants.filter((enfant): enfant is Node | string => enfant !== null && enfant !== false));
  return element;
}
