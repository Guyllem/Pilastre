import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ENCRES } from '../../src/rendu/encres.ts';

const lire = (fichier: string) => readFileSync(new URL(`../../${fichier}`, import.meta.url), 'utf8');

test('l’interface et les dessins sont imprimés avec les mêmes encres', () => {
  const encres = new Map(Object.entries(ENCRES).map(([nom, teinte]) => [nom.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`), teinte.toLowerCase()]));
  const variables = [...lire('src/ui/styles.css').matchAll(/^ {2}--([a-z-]+): (#[0-9a-f]{6});$/gm)];
  expect(variables.length).toBeGreaterThan(5);
  for (const [, nom, teinte] of variables) expect(encres.get(nom!), `--${nom}`).toBe(teinte);
  expect(lire('index.html')).toContain(`<meta name="theme-color" content="${encres.get('nuit')}" />`);
});
