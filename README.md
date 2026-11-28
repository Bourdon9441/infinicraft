# 🧪 InfiniCraft

Ton propre **Infinite Craft**, entièrement en français et **100 % hors-ligne** : pas de serveur, pas de clé API, juste un navigateur.

## Comment jouer

1. Ouvre `index.html` dans ton navigateur (double-clic suffit).
2. Tu commences avec 4 éléments de base : **Eau 💧, Feu 🔥, Vent 🌬️, Terre 🌍**.
3. Clique sur un élément de la liste pour le déposer sur le plateau.
4. Glisse un élément **sur un autre** pour les combiner :
   - Eau + Feu = **Vapeur** ♨️
   - Plante + Terre = **Arbre** 🌳
   - Vie + Océan = **Poisson** 🐟 … et plus de 130 autres recettes !
5. Les nouvelles découvertes s'ajoutent à ta liste (recherche disponible).
6. Double-clique sur un élément du plateau pour le supprimer.
7. Ta progression est **sauvegardée automatiquement** dans le navigateur (localStorage). Le bouton « 🗑️ Tout effacer » remet la partie à zéro.

## Fonctionnalités

- 🇫🇷 Interface et éléments entièrement en français
- 📕 Plus de 130 recettes intégrées (aucune connexion requise)
- 🔍 Barre de recherche dans les éléments découverts
- 💾 Sauvegarde automatique de la partie
- 🔊 Petits sons de fusion (coupables avec le bouton en bas à droite)
- 📱 Fonctionne aussi sur mobile (tactile)

## Structure

```
.
├── index.html      # Page du jeu
├── style.css       # Styles
└── js/
    ├── recipes.js  # Dictionnaire des recettes + emojis
    ├── game.js     # Logique du jeu (drag & drop, fusion, sauvegarde)
    └── validate.js # Vérification du dictionnaire (node js/validate.js)
```

## Ajouter tes propres recettes

Ouvre `js/recipes.js` et ajoute une ligne dans `RECIPES` :

```js
"eau|cafe": "Café serré"
```

La clé se construit ainsi : les deux noms d'éléments en **minuscules sans accents**, **triés alphabétiquement**, joints par `|`. Puis ajoute l'emoji correspondant dans la table de `emojiFor(name)` si besoin.
