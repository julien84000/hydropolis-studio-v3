# Matrice de preuves par ligne du catalogue d’origine

**142 245 lignes, 29 marques** : couverture du registre de départ réconciliée par marque. 142 244 clés marque + code distinctes. Le code interne Resigres RES-URBAN existe pour un receveur et une vasque : la famille doit faire partie de la clé de navigation. Les identifiants de sélection Radaway et les entrées générales des configurateurs ne sont pas des références de commande.

**61 485 lignes ont au moins une association indexée** dans cette passe, dont 36 303 vers un visuel de modèle Nicolazzi et non une photo de finition. **80 760 lignes restent sans association dans la matrice**. Aucun de ces nombres n’est un taux de vérification exhaustive chez les fabricants. Un champ vide dans le catalogue brut ne prouve pas l’absence du média sur le site. 4 566 lignes ont une classe R appariée (dont les huit 41zero42 One confirmées directement).

- **Nicolazzi** : les 36 303 déclinaisons du tarif retrouvent l’une des 1 089 entrées de visuel au modèle et à la bonne collection, avec vignette et page du catalogue d’origine. 210 déclinaisons portent l’indication d’un choix de poignée distinct. Ne pas traiter la photo du modèle comme exacte pour chaque finition ; aucun constat de fiche technique individuelle pour ces 36 303.
- **Dornbracht** : 662 associations photo par code dans l’index France, dont 17 copies WebP présentes ; 11 codes avec fiche, notice et dessin dans l’index technique, dont dix hors du lot photo. 672 lignes distinctes au total avec preuve indexée. Ni un lien produit construit d’après le code ni la photo d’une autre finition ne valent vérification.
- **Ritmonio** : trois codes variante explicitement trouvés au [catalogue DOT316](https://www.ritmonio.it/wp-content/uploads/2017/03/D61_definitivo_lres.pdf#page=17) et huit lignes associées à deux bases sur un [plan DOT316 Round](https://www.ritmonio.it/it/download/?code=2388316876#page=2). L’[index fabricant DOT316](https://www.ritmonio.it/en/bath-shower/bath/dot316/) affiche les couples façade / corps ; les traiter à la configuration exacte, pas au niveau de la marque.
- **Zucchetti** : 3 343 bases tarifaires, 3 341 URL distinctes stockées ; les URL seules ne constituent pas une preuve fabricant. Priorité au contrôle direct par clé collection + base, puis à la finition.

## Fichiers
- `preuves-articles.ndjson.gz` : une ligne JSON par entrée de catalogue, sans tarif, remise, identifiant personnel ou données projet ; niveaux par code, modèle, alias ou visionneuse distincts.
- `couverture-articles.json` : volumes réconciliés, couverture et gaps par marque, doublons.
- `build-reference-ledger.cjs` : générateur autonome à exécuter contre le panier de sources de la base initiale, y compris les modules de catalogue spécifiques.

Prochaine priorité : augmenter la couverture directe Ritmonio/Zucchetti et distinguer rigoureusement les disponibilités de plans, photos et corps d’encastrement. Le registre de lignes et les tables de variantes ne doivent pas être additionnés.
