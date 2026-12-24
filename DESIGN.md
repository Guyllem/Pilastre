---
name: Pilastre
description: Un jeu de fusion d'astres imprimé comme une étiquette de boîte d'allumettes.
colors:
  nuit: "#10262b"
  nuit-profonde: "#0b1c20"
  nuit-claire: "#2a4a4e"
  papier: "#f4e7cb"
  papier-doux: "#c9cfbd"
  jaune: "#f5b52e"
  vermillon: "#e4532f"
  bleu: "#2e78b5"
  orange: "#ee8a2d"
  vert: "#6ba557"
  brun: "#7e3f30"
  rose: "#edc2a4"
  paille: "#f6d58b"
  ciel: "#63abcf"
  opaline: "#b5dacb"
  cendre: "#9ba89f"
typography:
  display:
    fontFamily: "Galindo, Trebuchet MS, sans-serif"
    fontSize: "clamp(2.25rem, 6.4vh, 4rem)"
    fontWeight: 400
    lineHeight: 1
  headline:
    fontFamily: "Galindo, Trebuchet MS, sans-serif"
    fontSize: "clamp(1.625rem, 3.6vmin, 2.125rem)"
    fontWeight: 400
    lineHeight: 1.1
  title:
    fontFamily: "Galindo, Trebuchet MS, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.15
  body:
    fontFamily: "Kiwi Maru, Georgia, serif"
    fontSize: "1.0625rem"
    fontWeight: 500
    lineHeight: 1.55
    letterSpacing: "0.005em"
  label:
    fontFamily: "Kiwi Maru, Georgia, serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  none: "0px"
  tete-allumette: "50%"
components:
  bouton-principal:
    backgroundColor: "{colors.jaune}"
    textColor: "{colors.nuit}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "0.62em 1.25em 0.68em"
  bouton-danger:
    backgroundColor: "{colors.vermillon}"
    textColor: "{colors.nuit-profonde}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "0.62em 1.25em 0.68em"
  bouton-neutre:
    backgroundColor: "{colors.nuit-claire}"
    textColor: "{colors.papier}"
    typography: "{typography.title}"
    rounded: "{rounded.none}"
    padding: "0.62em 1.25em 0.68em"
  bouton-icone:
    textColor: "{colors.papier}"
    size: "48px"
    padding: "9px"
  bouton-icone-hover:
    textColor: "{colors.jaune}"
  dialogue:
    backgroundColor: "{colors.nuit}"
    textColor: "{colors.papier}"
    rounded: "{rounded.none}"
    padding: "7px"
    width: "min(520px, calc(100vw - 28px))"
  objet:
    textColor: "{colors.papier}"
    rounded: "{rounded.none}"
    padding: "9px 12px 9px 10px"
  objet-actif:
    backgroundColor: "{colors.nuit-profonde}"
  bandeau:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.nuit}"
    rounded: "{rounded.none}"
    padding: "0.3em 1em 0.4em"
---

# Système visuel de Pilastre

## Vue d'ensemble

**Idée directrice : « L'étiquette de boîte d'allumettes »**

Tout le jeu a l'air imprimé : des aplats d'encre, un trait sombre, des trames de points et un papier crème. Trois encres de couleur (jaune, vermillon, bleu) sont posées sur un fond nuit. Les autres teintes viennent de leur superposition ou d'une encre éclaircie.

Les astres sont les seuls personnages, et ce qu'on voit en premier. L'interface autour reste plate : filets de papier, angles droits, peu de boutons. Le ciel est un aplat à peine irrégulier, dont les étoiles sont de petits manques d'encre.

Les objets de l'interface viennent de la boîte d'allumettes : la limite de jeu est un grattoir, les réserves se comptent en allumettes, la jauge et les curseurs sont des allumettes couchées. Le mouvement vient de l'imprimerie : une encre arrive décalée, puis se cale.

**En bref :**
- Fond nuit, texte et filets de papier crème.
- Trois encres, leurs surimpressions et quelques teintes tramées.
- Ombres en trame de points, jamais en flou.
- Angles droits partout, sauf la tête des allumettes.
- Onze astres de la même famille, chacun avec un détail et un caractère à lui.

## Couleurs

Une palette d'imprimeur, courte et chaude sur fond sombre. La source est `src/rendu/encres.ts` ; `src/ui/styles.css` en répète une partie sous forme de variables, et un test vérifie qu'elles restent identiques.

### Principale
- **Jaune** : l'action et ce qui mérite l'attention. Bouton principal, contour du focus, objet en cours d'usage, interrupteur allumé, record battu, plus grand astre atteint. Aussi l'encre de Saturne et du Soleil.

### Secondaire
- **Vermillon** : le danger. Bouton qui détruit pour de bon, grattoir qui chauffe, viseur de la météorite. C'est aussi l'encre d'accent de la boîte : tête d'allumette, filets des parois, trame du logo, soulignement des liens au survol, joues des astres.

### Tertiaire
- **Bleu** : réservé aux dessins (Neptune, ombre de la Terre, onde gravitationnelle). Aucun élément d'interface n'est bleu.

### Neutres
- **Nuit** : fond de page, fond des dialogues, trait de tous les dessins, texte posé sur du jaune ou du papier.
- **Nuit profonde** : intérieur de la boîte, objet actif, voile derrière les dialogues, texte posé sur du vermillon.
- **Nuit claire** : bouton neutre, séparateurs, partie vide des jauges, cadre des objets au repos.
- **Papier** : texte, filets, parois de la boîte, reflets des astres.
- **Papier doux** : texte secondaire de l'interface (unités, dates, légendes). Ne sert à aucun dessin.

### Surimpressions et trames
- **Surimpressions** : jaune + vermillon = orange ; jaune + bleu = vert ; vermillon + bleu = brun. Le mélange apparaît vraiment quand les encres se décalent.
- **Trames sur papier** : rose, paille, ciel, opaline, cendre. Elles servent aux astres, aux objets et aux effets, pas à l'interface.

### Règles
**La règle de la palette fermée.** Une couleur absente d'`encres.ts` n'entre pas dans un dessin. On choisit une encre de la liste, au besoin avec de la transparence.

**La règle du jaune.** Un seul bouton jaune par écran ou dialogue : l'action attendue.

**La règle du vermillon.** Un bouton vermillon détruit définitivement, et le clavier se place d'abord sur le choix prudent. Le vermillon ne sert jamais à écrire : sur la nuit, son contraste n'est que de 4,2.

## Typographie

**Titres :** Galindo (repli Trebuchet MS)
**Textes :** Kiwi Maru 500 (repli Georgia)

**Caractère :** Galindo est irrégulière et ronde, comme un lettrage d'emballage. Kiwi Maru, à empattements doux, porte les phrases. Les deux polices sont embarquées dans le fichier, en une seule graisse chacune. Kiwi Maru est réduite aux caractères latins. Galindo reste entière, car sa licence réserve son nom à la version d'origine.

### Hiérarchie
- **Display** : le score en cours, sans jamais dépasser 28 % de la largeur de sa colonne : six chiffres y tiennent. En fin de partie, il monte à `clamp(2.75rem, 8vh, 4.25rem)`.
- **Headline** : titre d'un dialogue. Celui des scores va jusqu'à 2.75rem.
- **Title** : boutons et sous-titres. Les liens du menu sont à 1.5rem.
- **Body** : phrases, consignes, lignes de tableau.
- **Label** : précisions, dates, texte du prochain palier, souvent en papier doux. Celui du palier rétrécit avec sa colonne (`min(0.9375rem, 5.1cqi)`) pour tenir sur une ligne. Dans une colonne de 267px ou moins, il en occupe toujours deux.

### Règles
**La règle des deux voix.** Galindo pour ce qui se repère (titres, boutons, nombres, touches, noms d'objets), Kiwi Maru pour ce qui se lit. Pas de gras simulé : l'insistance passe par Galindo ou par le jaune.

**La règle de la casse.** Le texte s'écrit en casse normale, jamais tout en capitales.

## Mise en page

L'accueil et les scores sont des étiquettes pleine fenêtre, à `clamp(12px, 2.6vmin, 26px)` du bord. L'accueil a deux cases séparées par un filet : le nom et le menu à gauche (38 %, 330px au moins), la pile d'astres à droite.

En partie, la boîte est au centre et prend toute la hauteur. Le score et l'ordre des fusions sont à gauche, alignés vers la boîte ; l'astre suivant, les objets et le prochain palier sont à droite. Les colonnes latérales font de 140 à 272px.

Il n'y a pas d'échelle d'espacement fixe : les marges suivent la fenêtre avec `clamp()`, bornées en pixels.

- **Fenêtre plus haute que large (rapport sous 11/10)** : tout passe en une colonne. Score et astre suivant au-dessus de la boîte, objets sur trois colonnes puis ordre des fusions en dessous.
- **Paysage de 620px de haut ou moins** : les noms de la liste des fusions quittent la vue, mais restent lus par un lecteur d'écran.
- **Colonne d'objets de 267px ou moins** : le nom de l'objet passe sous l'icône.
- **Texte long** : le bouton du dialogue reste collé en bas ; un fondu tramé et une flèche signalent la suite.

**La règle de la boîte dégagée.** Rien ne recouvre un astre qui déborde, ni celui que tient le satellite, ni l'astre suivant. Les messages courts se posent tout en haut de la zone de jeu, sur une ligne : ils ne couvrent un instant que le satellite.

## Relief et profondeur

Aucune ombre portée, aucun flou, aucun halo. La profondeur vient de trois choses : la nuit profonde dans la boîte, les filets autour des étiquettes, et un voile tramé derrière les dialogues (points de nuit profonde tous les 6px, sur un aplat à 60 %).

**La règle du calage.** La plaque de couleur d'un bouton est imprimée 3px à côté de son filet. Ce n'est pas une ombre : c'est le fond du bouton, et il se cale sous le filet au survol. Dans l'interface, seuls les boutons l'ont ; le logo a le sien, plus léger, dans sa trame.

## Formes

- **Angles** : droits pour tous les cadres, boutons, champs et dialogues. Seule la tête d'une allumette est ovale (jauge, curseurs).
- **Filets** : 3px de papier pour une étiquette, doublés d'un filet de 1px ; 2px pour un bouton ou un objet ; 1px en nuit claire pour séparer des lignes.
- **Trames** : des points dont la taille varie, jamais leur opacité. Sur un astre, elles sont à 45°, avec un pas d'un dixième du rayon, entre 4,2 et 8px.
- **Icônes** : dessinées dans une grille de 48. Les objets ont des aplats d'encre, et un trait nuit autour des formes pleines. Pause, fermer et retour sont des silhouettes un peu irrégulières, d'une seule couleur.
- **Logo** : « Pil » posé sur « astre », lettres de papier un peu penchées, trame vermillon vers le bas. Le point du i est Pluton, vivant.

## Composants

### Boutons
- **Principal, danger, neutre** : même forme, seule la plaque change (jaune, vermillon, nuit claire).
- **Survol et focus** : la plaque se cale en 0,2 s avec un léger dépassement. À l'appui, elle passe de l'autre côté (-2px) en 0,04 s. Le focus ajoute un tireté jaune de 3px.
- **Lien de menu** : Galindo sans cadre, souligné de 4px de vermillon de gauche à droite.
- **Bouton icône** : 48px, papier, jaune au survol.

### Étiquettes : dialogues et fin de partie
Double filet de papier sur fond nuit, largeur de 430, 520 ou 960px selon le contenu. L'étiquette arrive en 0,28 s, depuis 96 % de sa taille. L'étiquette de fin de partie fait 452px et arrive en 0,32 s, avec le plus grand astre atteint posé à cheval sur son bord haut.

### Objets
Un cadre nuit claire avec l'icône, le nom, la touche et trois allumettes. Le cadre passe au papier au survol, au jaune pendant l'usage. Une allumette dépensée devient un pointillé. Une réserve vide met l'icône en gris. Un refus secoue le cadre.

### Réglages
Le curseur est une allumette : bois en papier jusqu'à la valeur, tête vermillon à saisir. L'interrupteur est un tiroir rectangulaire, jaune quand il est ouvert.

### Bandeau, étiquette de nom, case « Ensuite »
Aplat de papier, texte nuit en Galindo, sans contour. C'est la forme des messages brefs et des intitulés.

### Boîte et satellite
La boîte est vue de face : parois de papier, filet vermillon, intérieur nuit profonde. Le grattoir est brun au repos, vermillon quand la pile approche, puis brûle en jaune des deux bords vers le centre ; quand les flammes se rejoignent, la partie est perdue. Le satellite est une boule de papier à bande vermillon, avec quatre antennes à bout jaune et deux pinces.

### Famille d'astres
Un astre se dessine sur un disque de rayon 1, qui est aussi son disque de collision. Le code est dans `src/rendu/astres/`.

**Ce qui est commun à tous**
- **Trait** : nuit, 4,5 % du rayon et jamais moins de 1,5px, un peu plus épais côté ombre et pas tout à fait rond.
- **Lumière** : elle vient d'en haut à gauche et ne tourne jamais avec l'astre. Ombre en croissant tramé à droite et en bas, deux coups de gouge en papier en haut à gauche, mince liseré de papier côté lumière. Pas de coups de gouge sur un fond papier (Lune, Jupiter).
- **Visage** : yeux ovales nuit à ±0,315 du centre, avec un reflet de papier côté lumière ; bouche à 0,26 sous le centre ; joues à ±0,56, en trame vermillon (rose pour Mars, déjà vermillon).
- **Débords** : anneaux et flammes passent derrière tous les corps. Seule la moitié avant d'un anneau repasse sur son astre, sous les yeux.

**Ce qui distingue chacun**

| Astre | Rayon | Fond, ombre | Détail | Caractère |
|---|---|---|---|---|
| Pluton | 0,38 | rose, brun | grand cœur clair | timide, pleure au lieu de transpirer |
| Lune | 0,50 | papier, cendre | mer grise autour de l'œil | ensommeillée, paupières lourdes |
| Mercure | 0,64 | cendre, nuit claire | cratère en étoile | pressé, sourire de travers |
| Mars | 0,80 | vermillon, brun | calotte qui coule, balafre | fougueux, une dent qui dépasse |
| Vénus | 0,98 | paille, orange | boucles de nuages | coquette, cils et grain de beauté |
| Terre | 1,18 | ciel, bleu | continents verts, nuages | joyeuse, bouche ouverte |
| Neptune | 1,42 | bleu, nuit | tache sombre, traînées | rêveur, regard au loin |
| Uranus | 1,68 | opaline, ciel | cerceau presque debout | étourdi, tête penchée, bouche en « o » |
| Saturne | 2,00 | jaune, brun | large anneau sous le menton | fier, yeux mi-clos |
| Jupiter | 2,42 | papier, brun | bandes et tache rouge | jovial, toutes dents dehors |
| Soleil | 2,95 | jaune, orange | couronne de flammes | radieux, grand sourire |

**Taille et niveau de détail** (rayon affiché, en pixels de la page)
- **Moins de 17** : ni trame ni liseré, un seul reflet, joues unies, motif réduit à l'essentiel.
- **De 17 à 34** : trame et motifs principaux, joues encore unies.
- **34 et plus** : tous les détails, joues tramées, piqûres d'encre.
- Sous 34, les traits du visage grossissent, jusqu'à 30 % de plus à 12px.

**Expressions** : calme, joie, surprise, choc, curiosité, inquiétude, panique, sommeil. Chacune part du visage au repos de l'astre, qui peut y ajouter ses écarts. Au calme, chaque astre a en plus une petite manie de tête.

**Ajouter un astre**
1. Lui donner un rayon : chaque astre est 18 à 32 % plus grand que le précédent.
2. Choisir un fond et une ombre dans les encres, puis un seul grand détail, reconnaissable en silhouette ou en gris.
3. Lui écrire un caractère, une manie et ses encres d'effets (`caracteres.ts`, `manies.ts`, `effets.ts`), sans toucher aux proportions du visage.
4. Le vérifier à 8, 25 et 100px de rayon, à côté de ses voisins.
5. S'il déborde du disque, rester sous 2,1 fois son diamètre (limite des vignettes) et lui faire de la place dans la liste des fusions.

### Effets
- **Fusion** : le nouvel astre naît en 0,42 s. Ses encres arrivent séparées, se superposent, puis se calent. Une couronne de points et des gouttes à ses couleurs l'accompagnent, plus fortes quand l'astre est grand. L'image tremble à partir de Neptune.
- **Supernova** : les deux Soleils s'effondrent en 0,5 s, puis cinq étoiles d'encre s'ouvrent, se calent, et une trame les ronge depuis le centre (1,7 s).
- **Onde** : des ellipses tiretées, bleu et ciel en alternance, restent dans la boîte pendant 1,6 s.
- **Gouttes** : elles rétrécissent sans pâlir.
- **Animations réduites** : ni secousses, ni gouttes, ni rebonds, ni encres décalées, ni éclat de supernova. Les expressions, les points gagnés et les couronnes restent.

## À faire et à éviter

### À faire
- **Toujours** partir d'une étiquette pour un nouvel écran : fond nuit, double filet de papier, titre en Galindo.
- **Toujours** garder le jaune pour l'action attendue ou l'élément à remarquer.
- **Toujours** rendre une ombre ou un fondu par des points de trame.
- **Toujours** distinguer un astre par sa taille et un détail dessiné, pas par sa seule couleur.
- **Toujours** prévoir la version sans mouvement d'un nouvel effet.
- **Toujours** garder un nom lu par les lecteurs d'écran quand un texte quitte la vue.

### À éviter
- **Jamais** d'ombre portée, de halo, de flou ni de verre dépoli.
- **Jamais** de dégradé lisse comme décor. Le seul fondu est celui qui signale la suite d'un texte long, et il est tramé.
- **Jamais** de cadre, de bouton ni de champ aux coins arrondis.
- **Jamais** de bouton vermillon pour une action qu'on peut rattraper.
- **Jamais** d'emoji ni de caractère en guise d'icône : on dessine un SVG avec les encres.
- **Jamais** d'ombre ni de reflet qui tourne avec l'astre.
- **Jamais** de police, d'image ni de fichier distant : le jeu tient dans un seul fichier, hors ligne.
