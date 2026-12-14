# Matrice de preuves par ligne du catalogue d’origine

**142 245 lignes, 29 marques** : couverture du registre de départ réconciliée par marque. 142 244 clés marque + code distinctes. Le code interne Resigres RES-URBAN existe pour un receveur et une vasque : la famille doit faire partie de la clé de navigation avant d'utiliser ce code dans la recherche guidée. Les identifiants de sélection Radaway et les entrées générales des configurateurs ne sont pas des références de commande.

24 499 lignes ont au moins une preuve ou association dans les index ciblés de cette passe. **117 746 lignes n’en ont pas dans cette matrice** : ne pas les déclarer non documentées chez le fabricant. Notamment, un champ vide dans le catalogue brut n'est pas une constatation d'absence de photo ou de fiche aux étapes du configurateur. 4 566 lignes ont une classe R explicitement appariée (dont les huit 41zero42 One confirmées directement, hors autres échantillons non encore réunis).

- `preuves-articles.ndjson.gz` : une ligne JSON par entrée de catalogue, sans tarif, remise, identifiant personnel ou données projet. Les preuves exactes, au modèle, via règle/alias ou via visionneuse sont séparées.
- `couverture-articles.json` : volumes réconciliés, couverture et gaps par marque, doublons.
- `build-reference-ledger.cjs` : générateur autonome à exécuter contre le panier de sources de la base initiale, y compris les modules de catalogue spécifiques. Le registre de lignes et les tables de variantes ne doivent pas être additionnés.

Prochaine priorité : rapprocher les gammes volumineuses encore non couvertes dans ce registre (Nicolazzi, Ritmonio, Zucchetti, Dornbracht) et l’usage/les cotes manquants côté carrelage et parois. Les preuves d’un champ n’attestent pas le prix ou le bon PDF pour tous les articles.
