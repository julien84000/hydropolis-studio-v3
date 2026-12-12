# Robinetterie : recherche guidée (pilote)
- Base : main, V11.64.149. Changements isolés ; aucune mise en production.
- Catalogue → « Trouver une robinetterie » : saisir une demande ou modifier les critères détectés. On revient au parcours habituel par le rail des marques ou la recherche classique.
- Le texte est interprété localement par des règles : moteur d’IA distant non connecté. Pas de transmission de données, de prix ou de projets à un prestataire.
- Les teintes et aspects sont cherchés sur la même référence tarifaire. La finition fabricant reste le libellé de la carte. Les styles sont des tags éditoriaux par collection, pas des données fabricant, et couvrent une sélection initiale seulement.
- Dimensions, géométrie, nombre de sorties et de trous restent au configurateur. Ne pas assouplir automatiquement les autres critères.
- Prochaine étape : élargir les collections classées puis brancher, si souhaité, un interpréteur IA qui ne produit que des filtres structurés et réutilise le même contrôle catalogue.
- Tests ciblés : `node --test tests/catalog-guided.test.cjs`. Test navigateur : `CHROMIUM_PATH=/usr/bin/chromium node tests/catalog-guided-browser.cjs`.
