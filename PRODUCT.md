# Product

## Platform

web

## Stack

TypeScript sans framework, moteur physique Planck (portage de Box2D), rendu Canvas 2D, son Web Audio, le tout assemblé en un seul fichier HTML autonome.

## Users

Une personne francophone qui joue sur son PC Windows, seule, par sessions courtes, souvent le soir. Elle connaît le principe de Suika Game et veut enchaîner les parties sans installation ni compte.

## Product Purpose

Un jeu de fusion complet et fini : on lâche des astres dans un conteneur, deux astres identiques qui se touchent deviennent l'astre suivant, de Pluton au Soleil. Le jeu est réussi si l'on a envie de relancer une partie, et si l'on retrouve toujours sa partie telle qu'on l'a laissée.

## Positioning

Les fruits de Suika Game deviennent onze astres vivants, dans l'ordre Pluton, Lune, Mercure, Mars, Vénus, Terre, Neptune, Uranus, Saturne, Jupiter, Soleil. Chacun a un visage et un caractère ; deux Soleils finissent en supernova ; trois objets (Météorite, Étoile filante, Onde gravitationnelle) permettent de se sortir d'un mauvais pas.

## Operating Context

- Lancement par double-clic sur un fichier, dans le navigateur par défaut, sans commande à taper.
- Hors ligne en permanence : aucune ressource distante, polices comprises.
- Fenêtre de taille quelconque, souris et clavier.

## Capabilities and Constraints

- Sauvegarde locale uniquement : pas de compte, pas de serveur, pas de base distante.
- Partie en cours sauvegardée automatiquement et reprise à l'identique (astres, score, objets).
- Une partie enregistrée par une version précédente du fichier reste jouable.
- Si le navigateur cesse d'enregistrer, le jeu le dit et continue tant que la fenêtre est ouverte.
- Ouvert dans deux fenêtres, le jeu ne se joue que dans la dernière ; l'autre se tait et propose de reprendre.
- La pause fige le son avec l'image.
- Dix meilleures parties datées, statistiques globales, réglages, effacement des données avec confirmation.
- Règles courtes montrées à la première partie, consultables ensuite.
- Interface entièrement en français.

## Brand Commitments

- Ton : sombre, soigné et mignon. Une identité propre, jamais l'air d'un template.
- Les astres forment une même famille : même trait, même lumière, mêmes proportions de visage. Ils sont toujours ce qu'on voit en premier ; le décor reste discret.
- Tous les visuels et tous les sons sont créés par le code du projet.
- Interdits explicites : dégradés violet-bleu néon, glassmorphism, halos partout, emojis en guise d'icônes, cartes arrondies empilées, police par défaut type Inter, textes marketing.

## Product Principles

1. L'astre d'abord : tout ce qui n'aide pas à viser, lire ou réagir s'efface.
2. Une partie n'est jamais perdue par accident : ni fermeture, ni clic malheureux, ni objet gâché.
3. La récompense suit le niveau : plus l'astre est grand, plus la fusion se voit et s'entend.
4. Le jeu dit les choses simplement, en français courant.

## Accessibility & Inclusion

- Tout est jouable au clavier seul comme à la souris seule.
- Réduction des animations réglable, initialisée sur la préférence du système.
- Les astres se distinguent par la taille et un détail dessiné, jamais par la couleur seule.
