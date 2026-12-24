# Contribuer

Les bugs et les idées ont leur place dans les [issues](https://github.com/Guyllem/Pilastre/issues). Pour proposer du code, voici la marche à suivre.

1. Pars de `develop` et crée une branche `feature/ton-sujet`. La branche `main` ne contient que les versions publiées.
2. Écris d'abord un test qui échoue, puis le code qui le fait passer. Les règles du jeu se testent dans `tests/unitaires`, l'interface dans `tests/navigateur`.
3. Lance `npm run construire`, puis ajoute `Pilastre.html` à ton commit. Ce fichier est généré, et la vérification automatique refuse une version qui ne correspond pas au code.
4. Lance `npm test`. Si tu as touché à l'interface, au dessin ou au son, lance aussi `npm run test:navigateur`.
5. Ouvre ta pull request vers `develop`.

## Conventions

- Les messages de commit s'écrivent en français, sous la forme `type (portée) : message`. Les types sont `feature`, `fix`, `docs`, `config`, `test` et `refactor`.
- Le code se documente par des docstrings. Un commentaire dans le corps d'une fonction reste exceptionnel.
- Le jeu fonctionne hors ligne. Aucune ressource ne se charge depuis Internet, polices comprises.
- Tout nouvel écran ou dessin suit [DESIGN.md](DESIGN.md).

GitHub ne vérifie ni la fluidité ni le son, car ses machines n'ont ni carte graphique ni carte son. Ces deux mesures se font sur un vrai PC, avec `npm run test:navigateur`. À l'inverse, `npx vitest run --project navigateur-leger` rejoue les parties comme GitHub, en ouvrant moins de pages à la fois : c'est utile sur une petite machine.
