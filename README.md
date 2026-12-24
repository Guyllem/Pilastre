# Pilastre

Un jeu de fusion dans l'espace : on empile des astres, deux identiques n'en font plus qu'un, de Pluton au Soleil.

## Lancer le jeu

Double-clique sur **`Pilastre.html`**. Il s'ouvre dans ton navigateur et fonctionne hors ligne : tout est dans ce seul fichier, que tu peux déplacer ou copier où tu veux.

La partie en cours, les scores et les réglages sont gardés par le navigateur. Rouvre donc le jeu avec le même, et sans navigation privée.

## Règles

- Vise, puis lâche un astre dans la boîte. Deux astres identiques qui se touchent fusionnent en un astre plus grand.
- L'ordre : Pluton, Lune, Mercure, Mars, Vénus, Terre, Neptune, Uranus, Saturne, Jupiter, Soleil. Seuls les cinq premiers se lâchent.
- Plus l'astre créé est grand, plus il rapporte : de 1 point pour une Lune à 55 pour un Soleil. Deux Soleils finissent en supernova, pour 1 000 points.
- La partie est perdue quand un astre touche le grattoir, en haut de la boîte, pendant 2 secondes. Le grattoir s'enflamme pour prévenir.
- Trois objets, un de chaque au départ et trois au maximum. On en regagne à 250, 600, 1 050, 1 600 points, puis de plus en plus loin.

| Objet | Effet |
| --- | --- |
| Météorite | Détruit l'astre choisi |
| Étoile filante | Fait grandir l'astre choisi d'un niveau |
| Onde gravitationnelle | Secoue toute la boîte |

| Action | Souris | Clavier |
| --- | --- | --- |
| Viser | déplacer | `←` `→` ou `Q` `D` |
| Lâcher | clic | `Espace`, `Entrée` ou `↓` |
| Objets | clic sur l'objet, puis sur l'astre | `1` `2` `3`, flèches pour choisir, `Entrée` |
| Annuler un objet | clic droit ou « Annuler » | `Échap` |
| Pause | bouton en haut à droite | `Échap` ou `P` |

## Modifier le jeu

Il faut [Node.js](https://nodejs.org) 24 ou plus récent, et Chrome pour les tests dans le navigateur.

```sh
npm install
npm run dev               # version de travail, rechargée à chaque modification
npm run construire        # vérifie les types et régénère Pilastre.html
npm test                  # règles, score, objets, défaite, sauvegarde, son
npm run test:navigateur   # joue de vraies parties dans Chrome
```

### Structure

| Dossier | Rôle |
| --- | --- |
| `src/jeu` | Les règles, sans affichage ni son : physique, fusions, score, objets, défaite, sauvegarde |
| `src/rendu` | Le dessin dans le canvas : astres, boîte, satellite, effets |
| `src/son` | Musique et bruitages, entièrement synthétisés |
| `src/ui` | Les écrans et dialogues, en HTML et CSS |
| `src/application.ts` | Relie le tout : boucle, souris et clavier, sauvegarde automatique |
| `outils` | Bancs d'essai : équilibrage par joueurs simulés, planches des astres, écoute des sons |
| `tests` | `unitaires` pour les règles, `navigateur` pour les parties réelles |

Les décisions de conception sont dans `PRODUCT.md`, le système visuel (encres, typographie, famille d'astres) dans `DESIGN.md`.

Les règles émettent des événements (`fusion`, `impact`, `fin`…) que le dessin et le son se contentent de suivre. Pour régler la difficulté : `src/jeu/constantes.ts`, `niveaux.ts` et `objets.ts`, puis `node outils/equilibrage.ts`.

## Crédits

Physique : [Planck.js](https://github.com/piqnt/planck.js) (licence MIT), portage de Box2D. Polices : Galindo et Kiwi Maru (licence OFL, textes dans `src/ui/polices`). Les dessins et les sons sont créés par le code du projet.
