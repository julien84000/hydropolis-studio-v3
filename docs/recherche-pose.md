# Couverture de la recherche locale

Base main 11.64.215 (82cb4a8b235b92777d2ca32f470804387780d09d). Reprise des contrats de l’audit #306, sauf AUD-N hors périmètre. Aucun changement de la règle noyer ni de #305.

| Famille | Critères pris en charge | Données manquantes ou limites | Requêtes testées |
|---|---|---|---|
| Baignoires | Identité, collection, pose, couleur, aspect | Dimensions non normalisées. Un modèle à configurer sans finition ne prouve pas le blanc | baignoire îlot blanche, en îlot, pose libre, autoportante |
| Bidets | Type et pose explicites, couleur | Un libellé WC seul est insuffisant | bidet suspendu blanc |
| Sèche-serviettes | Type, catégorie, couleur et aspect simultanés | Puissance et énergie non filtrées. IRSAP authentifié non testé | sèche-serviettes noir mat |
| Vasques | Type et teinte cohérente, Oltremare Cielo reconnu | Vocabulaire de teintes limité, aucune interprétation des photos | vasque bleue |
| WC | Famille, couleur et aspect | Pose non systématique | WC blanc mat |
| Receveurs | Famille, couleur, aspect | Dimensions non filtrées | receveur blanc mat |
| Meubles | Type et matière selon métadonnées existantes | Nature du bois non certifiée | meuble lavabo en noyer |
| Robinetterie | Usage, installation, style, finition, trous | Style documenté sur certaines collections seulement | robinetterie industrielle |
| Carrelage | Format ou côté, effet, couleur, épaisseur, classement, marque | Classement absent sur certaines références | carrelage marbre bleu 120 cm, marbre vert 120 × 120 R10, marbre vert Marazzi 120 × 120 R10 |

## Contrôles sur fichiers réels

52 fichiers du manifeste, 140 877 lignes brutes. Comptages avant enrichissements et catalogues séparés.

- 20 baignoires Recor dont RECOR-CROSBY-137-X-76-WHITE (collection Baignoires îlot, Blanc peint / apprêt). RECOR-CARLTON-178-X-80-RAW-NH écartée, fonte brute extérieure. Exclusion de la pose encastrée et des accessoires également testée par mutation.
- 25 bidets dont Catalano 0118501001 suspendu blanc. 0119551001 blanc au sol exclu. Cielo ajoute 13 lignes admissibles.
- 8 sèche-serviettes dont Dornbracht 83304979-33 noir mat. 83304979-00 chromé exclu. Variante noire brillante et radiateur générique exclus par mutation.
- Cielo, 10 396 lignes parcourues dont 96 vasques bleues. Sanycces, 4 441 variantes parcourues, aucune correspondance aux quatre demandes prioritaires. IRSAP utilise le parcours paginé par catégorie, sans accès à sa base privée pendant ces tests.
- 13 carreaux bleus. Florim 793695 seule référence verte exacte, zéro sous restriction Marazzi. TH1233PB présent et aucune collection Lefroy Brooks hors Ten Ten.

## Reproduction

Depuis la racine, avec Node 24, dépendances du projet, Playwright et Chromium.

```sh
ASTRA_TABLE=/tmp/familles.md node --test tests/astra-{catalogue,search,groq}.cjs
node tests/astra-ui.cjs
```

77 tests Node réussis dont le contrat Groq simulé. Groq réel non sollicité. Interface de branche encore à valider. Le lanceur Chromium local est incomplet, et le navigateur distant ne peut pas joindre le serveur local. La seconde commande démarre un serveur isolé, attend la fin de chaque recherche et vérifie les cartes à 1440 et 390 px. Si nécessaire définir CHROMIUM_PATH et PLAYWRIGHT_MODULE. La base IRSAP reste à vérifier avec un catalogue autorisé.

## Inventaire des catégories brutes

Les lignes suivantes testent l’index par fabricant et référence pour chaque catégorie, sans supposer que chaque libellé est compris en langage naturel. Inclut Bette, Carrodrain, Hidrobox, Radaway et Naxani en plus du manifeste. Les identifiants internes Radaway ne sont pas des références tarifaires. Les catalogues à la demande sont décrits séparément ci-dessus.

Ordre des six compteurs dans chaque colonne : type, pose, couleur, finition, matière, dimensions. Seuls les champs structurés listés dans le test sont comptés. Un zéro en pose ne signifie pas que la collection ou le nom du modèle ne documente jamais la pose.

| Famille fournisseur | Lignes | Champs renseignés | Champs manquants | Recherche index testée |
|---|---:|---|---|---|
| Accessoire | 1285 | 0 / 0 / 0 / 0 / 0 / 0 | 1285 / 1285 / 1285 / 1285 / 1285 / 1285 | Bette B060-901 |
| Accessoire carrelage | 58 | 0 / 0 / 58 / 58 / 0 / 58 | 58 / 58 / 0 / 0 / 58 / 0 | Fioranese ESB901R |
| Accessoires | 26447 | 4349 / 0 / 0 / 25818 / 0 / 0 | 22098 / 26447 / 26447 / 629 / 26447 / 26447 | Clou CL/09.02099.83.01 |
| Accessoires de carrelage | 265 | 0 / 0 / 265 / 110 / 0 / 265 | 265 / 265 / 0 / 155 / 265 / 0 | WOW Design 124133 |
| Accessoires de salle de bains | 731 | 731 / 0 / 0 / 731 / 0 / 0 | 0 / 731 / 731 / 0 / 731 / 731 | Treemme IT5Z0501ZZZZ |
| Autres | 3211 | 0 / 0 / 0 / 3119 / 0 / 0 | 3211 / 3211 / 3211 / 92 / 3211 / 3211 | Dornbracht 10713809-00 |
| Autres produits | 567 | 567 / 0 / 0 / 567 / 0 / 0 | 0 / 567 / 567 / 0 / 567 / 567 | Galassia 9916BI |
| Baignoire | 2208 | 0 / 0 / 0 / 2105 / 0 / 0 | 2208 / 2208 / 2208 / 103 / 2208 / 2208 | Amphora RE015.BB |
| Baignoires | 32 | 8 / 0 / 0 / 17 / 0 / 0 | 24 / 32 / 32 / 15 / 32 / 32 | Clou CL/05.60020 |
| Bain | 9473 | 1982 / 0 / 0 / 9297 / 0 / 0 | 7491 / 9473 / 9473 / 176 / 9473 / 9473 | Catalano 7239010021 |
| Bidet | 5351 | 686 / 0 / 0 / 5333 / 0 / 0 | 4665 / 5351 / 5351 / 18 / 5351 / 5351 | Amphora RE008.BB |
| Bidets | 43 | 43 / 0 / 0 / 43 / 0 / 0 | 0 / 43 / 43 / 0 / 43 / 43 | Galassia 7814 |
| Caniveau de douche | 13 | 0 / 0 / 0 / 0 / 0 / 0 | 13 / 13 / 13 / 13 / 13 / 13 | Carrodrain CD-CFG-CAYMAN |
| Carrelage | 14938 | 0 / 0 / 14938 / 14427 / 0 / 14938 | 14938 / 14938 / 0 / 511 / 14938 / 0 | WOW Design 135551 |
| Collection Fioranese | 3 | 0 / 0 / 3 / 0 / 0 / 0 | 3 / 3 / 0 / 3 / 3 / 3 | Fioranese FIO-SOURCE-FIO-BRICK |
| Complément | 2 | 0 / 0 / 0 / 2 / 0 / 0 | 2 / 2 / 2 / 0 / 2 / 2 | Resigres RES-PORTE-SERVIETTES |
| Corps d’encastrement | 120 | 98 / 0 / 0 / 98 / 0 / 0 | 22 / 120 / 120 / 22 / 120 / 120 | Alpi INC1812 |
| Cuisine | 4282 | 474 / 0 / 0 / 4281 / 25 / 25 | 3808 / 4282 / 4282 / 1 / 4257 / 4257 | Whitebirk WB-MELLOR |
| Dalle | 5 | 0 / 0 / 5 / 5 / 0 / 5 | 5 / 5 / 0 / 0 / 5 / 0 | Fioranese CLO28PR |
| Douche | 35085 | 13640 / 0 / 0 / 34512 / 0 / 0 | 21445 / 35085 / 35085 / 573 / 35085 / 35085 | Amphora RE006.EXT.BB |
| Décor et pièce spéciale | 90 | 0 / 0 / 90 / 0 / 0 / 90 | 90 / 90 / 0 / 90 / 90 / 0 | 41zero42 4101319 |
| Lavabo | 26252 | 6048 / 0 / 0 / 25975 / 0 / 0 | 20204 / 26252 / 26252 / 277 / 26252 / 26252 | Amphora RE001.BB |
| Lavabos | 1380 | 1309 / 0 / 0 / 294 / 0 / 0 | 71 / 1380 / 1380 / 1086 / 1380 / 1380 | Clou CL/02.27011 |
| Lave-mains | 232 | 0 / 0 / 0 / 145 / 0 / 0 | 232 / 232 / 232 / 87 / 232 / 232 | Clou IB/03.03097 |
| Meuble | 4 | 0 / 0 / 0 / 4 / 0 / 0 | 4 / 4 / 4 / 0 / 4 / 4 | Resigres RES-TIROIRS-SUR-MESURE |
| Meubles | 1193 | 1108 / 0 / 0 / 21 / 739 / 0 | 85 / 1193 / 1193 / 1172 / 454 / 1193 | Clou CL/07.36.030.21 |
| Meubles et structures | 154 | 154 / 0 / 0 / 154 / 0 / 0 | 0 / 154 / 154 / 0 / 154 / 154 | Galassia 7720BI |
| Miroir | 260 | 0 / 0 / 0 / 103 / 0 / 0 | 260 / 260 / 260 / 157 / 260 / 260 | Resigres RES-RD-SQ |
| Miroirs | 27 | 0 / 0 / 0 / 16 / 0 / 0 | 27 / 27 / 27 / 11 / 27 / 27 | Clou CL/08.07.040.04 |
| Mosaïque | 59 | 0 / 0 / 59 / 59 / 0 / 59 | 59 / 59 / 0 / 0 / 59 / 0 | Fioranese THC3M1 |
| Panneau | 1 | 0 / 0 / 0 / 0 / 0 / 0 | 1 / 1 / 1 / 1 / 1 / 1 | Hidrobox HBX-CFG-PANNEAUX-MURAUX |
| Paroi de douche | 192 | 154 / 0 / 0 / 192 / 0 / 0 | 38 / 192 / 192 / 0 / 192 / 192 | Samo SAMO-HEXA |
| Pièces détachées | 1052 | 769 / 0 / 0 / 823 / 0 / 0 | 283 / 1052 / 1052 / 229 / 1052 / 1052 | Clou IB/1046.4002 |
| Plan de vasque | 6 | 0 / 0 / 0 / 6 / 0 / 0 | 6 / 6 / 6 / 0 / 6 / 6 | Resigres RES-ATENEA |
| Plan de vasque pour meuble | 6 | 0 / 0 / 0 / 6 / 0 / 0 | 6 / 6 / 6 / 0 / 6 / 6 | Resigres RES-SELENE |
| Plan vasque | 1 | 0 / 0 / 0 / 1 / 0 / 0 | 1 / 1 / 1 / 0 / 1 / 1 | Sira Concrete SIRA-ARCTIC |
| Plinthe | 9 | 0 / 0 / 9 / 9 / 0 / 9 | 9 / 9 / 0 / 0 / 9 / 0 | Fioranese ICB601R |
| Radiateur | 256 | 0 / 0 / 0 / 237 / 0 / 0 | 256 / 256 / 256 / 19 / 256 / 256 | Sbordoni SBSPAR3/1CR |
| Receveur | 7 | 0 / 0 / 0 / 7 / 0 / 0 | 7 / 7 / 7 / 0 / 7 / 7 | Resigres RES-EXTRAPLANO-LATERAL |
| Receveurs de douche | 18 | 18 / 0 / 0 / 18 / 0 / 0 | 0 / 18 / 18 / 0 / 18 / 18 | Galassia 1080 |
| Revêtement | 72 | 0 / 0 / 0 / 4 / 0 / 0 | 72 / 72 / 72 / 68 / 72 / 72 | Sbordoni FABROC |
| Robinets, bondes et siphons | 146 | 0 / 0 / 0 / 70 / 0 / 0 | 146 / 146 / 146 / 76 / 146 / 146 | Clou CL/06.53011.29 |
| Robinetterie | 6632 | 1789 / 0 / 0 / 6362 / 0 / 0 | 4843 / 6632 / 6632 / 270 / 6632 / 6632 | Alpi AC132BI |
| Toilettes et bidets | 54 | 0 / 0 / 0 / 46 / 0 / 0 | 54 / 54 / 54 / 8 / 54 / 54 | Clou CL/04.01070 |
| Vasque | 9 | 0 / 0 / 0 / 9 / 0 / 0 | 9 / 9 / 9 / 0 / 9 / 9 | Resigres RES-AXIS |
| Vidage / siphon | 195 | 0 / 0 / 0 / 194 / 0 / 0 | 195 / 195 / 195 / 1 / 195 / 195 | Dornbracht 10400003-85 |
| WC | 1288 | 50 / 0 / 0 / 1213 / 0 / 0 | 1238 / 1288 / 1288 / 75 / 1288 / 1288 | Amphora RE016.BB |
| WC & bidet | 732 | 0 / 0 / 0 / 731 / 0 / 0 | 732 / 732 / 732 / 1 / 732 / 732 | Coalbrook COS045 |
| Éclairage | 188 | 0 / 0 / 0 / 186 / 0 / 0 | 188 / 188 / 188 / 2 / 188 / 188 | Sbordoni VA230CR |
