<img src="docs/images/accueil.png" width="100%" alt="L'accueil de Pilastre, avec le logo et le menu à gauche, et les onze astres empilés à droite">

# Pilastre

[![Vérification](https://github.com/Guyllem/Pilastre/actions/workflows/verification.yml/badge.svg?branch=main)](https://github.com/Guyllem/Pilastre/actions/workflows/verification.yml)

Un jeu de fusion dans l'espace, inspiré de Suika Game. On lâche des astres dans une boîte, et deux astres identiques qui se touchent n'en font plus qu'un, plus grand. Le but est d'aller de Pluton au Soleil sans faire déborder la boîte.

Tout le jeu tient dans un seul fichier HTML. Il fonctionne hors ligne, sans installation ni compte.

*In English: an offline merge game inspired by Suika Game, from Pluto to the Sun, in a single HTML file. The interface is in French.*

## Jouer

1. Télécharge **[Pilastre.html](https://github.com/Guyllem/Pilastre/releases/latest/download/Pilastre.html)**.
2. Double-clique dessus. Le jeu s'ouvre dans ton navigateur.

La partie en cours, les scores et les réglages sont gardés par le navigateur. Rouvre donc le jeu avec le même, et sans navigation privée. Pilastre est testé avec Chrome sous Windows.

## Règles

<p align="center">
  <img src="docs/images/partie.gif" width="720" alt="Une partie : un astre lâché déclenche une réaction en chaîne, deux Jupiters se rejoignent et deviennent un Soleil">
</p>

- Vise, puis lâche un astre dans la boîte. Deux astres identiques qui se touchent fusionnent en un astre plus grand, et les fusions peuvent s'enchaîner.
- Seuls les cinq plus petits astres se lâchent. L'astre suivant est toujours affiché.
- Plus l'astre créé est grand, plus il rapporte, de 1 point pour une Lune à 55 pour un Soleil. Deux Soleils finissent en supernova, pour 1 000 points.
- La partie est perdue quand un astre touche le grattoir, en haut de la boîte, pendant 2 secondes. Le grattoir s'enflamme pour prévenir.

<img src="docs/images/astres.png" width="100%" alt="Les onze astres dans l'ordre des fusions : Pluton, Lune, Mercure, Mars, Vénus, Terre, Neptune, Uranus, Saturne, Jupiter, Soleil">

### Objets

On a un exemplaire de chaque au départ, et trois au maximum. On en regagne à 250, 600, 1 050 et 1 600 points, puis de plus en plus loin.

| Objet | Effet |
| --- | --- |
| Météorite | Détruit l'astre choisi |
| Étoile filante | Fait grandir l'astre choisi d'un niveau |
| Onde gravitationnelle | Secoue toute la boîte |

### Commandes

| Action | Souris | Clavier |
| --- | --- | --- |
| Viser | déplacer | `←` `→` ou `Q` `D` |
| Lâcher | clic | `Espace`, `Entrée` ou `↓` |
| Objets | clic sur l'objet, puis sur l'astre | `1` `2` `3`, flèches pour choisir, `Entrée` |
| Annuler un objet | clic droit ou « Annuler » | `Échap` |
| Pause | bouton en haut à droite | `Échap` ou `P` |

| La supernova | La fin de partie | Les scores |
| --- | --- | --- |
| <img src="docs/images/supernova.png" width="256" alt="Deux Soleils réunis explosent en supernova et rapportent 1 000 points"> | <img src="docs/images/fin-de-partie.png" width="256" alt="La fin de partie, avec le score, l'écart avec le record et le plus grand astre atteint"> | <img src="docs/images/scores.png" width="256" alt="Les dix meilleures parties et les statistiques globales"> |

## Modifier le jeu

Il faut [Node.js](https://nodejs.org) 24 ou plus récent, et Chrome pour les tests dans le navigateur.

```sh
npm install
npm run dev               # version de travail, rechargée à chaque modification
npm run construire        # vérifie les types et régénère Pilastre.html
npm test                  # règles, score, objets, défaite, sauvegarde, son
npm run test:navigateur   # joue de vraies parties dans Chrome
```

Le jeu est écrit en TypeScript, sans framework. Il utilise le moteur physique Planck.js, dessine dans un canvas et fabrique ses sons avec Web Audio (l'interface audio des navigateurs).

| Dossier | Rôle |
| --- | --- |
| `src/jeu` | Les règles, sans affichage ni son : physique, fusions, score, objets, défaite, sauvegarde |
| `src/rendu` | Le dessin dans le canvas : astres, boîte, satellite, effets |
| `src/son` | La musique et les bruitages |
| `src/ui` | Les écrans et les dialogues, en HTML et CSS |
| `src/application.ts` | Relie le tout : boucle, souris et clavier, sauvegarde automatique |
| `outils` | Bancs d'essai : équilibrage par joueurs simulés, planches des astres, écoute des sons |
| `tests` | `unitaires` pour les règles, `navigateur` pour les parties réelles |

Les règles émettent des événements (`fusion`, `impact`, `fin`…) que le dessin et le son se contentent de suivre. La difficulté se règle dans `src/jeu/constantes.ts`, `niveaux.ts` et `objets.ts`, puis se vérifie avec `node outils/equilibrage.ts`.

Les choix du produit sont dans [PRODUCT.md](PRODUCT.md), et le système visuel (encres, polices, famille d'astres) dans [DESIGN.md](DESIGN.md). Pour proposer une modification, lis d'abord [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Le code, les dessins et les sons sont sous [licence MIT](LICENSE). On peut donc les réutiliser librement, à condition de garder la mention de l'auteur.

Le fichier du jeu embarque aussi [Planck.js](https://github.com/piqnt/planck.js), un portage du moteur Box2D (licence MIT), et les polices Galindo et Kiwi Maru (licence SIL Open Font). Leurs licences complètes sont jointes à la fin de `Pilastre.html`.
