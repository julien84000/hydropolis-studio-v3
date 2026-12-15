# Reprise Gilbert · lot2-tarifs-publics
Base main 31c6858202f4e6ee802f1bd595ee947eb5d8faba. Aucune modification Render. Dernier push vérifiable par git rev-parse origin/lot2-tarifs-publics.

[PR #237](https://github.com/julien84000/hydropolis-studio-v3/pull/237). Production V11.64.166 inchangée.
node tests/compare-public-prices.cjs réussi (option VL1 T006, absence, conflit, tarif HT). node scripts/compare-public-prices.cjs donne les identifiants Sanycces manquants et les six clés ambiguës Cielo. Sources dans public/ : cielo-public-prices.json.gz (10416 lignes), sanycces-catalogue.json (176 variantes HT), sira_tariff_2024.json (77 lignes et options normalisées). Aucun prix modifié.
Transfert privé visible, téléchargement refusé. Attendre pièces jointes autorisées hors Git : pricelist_25(1).xlsx, pricelist_25.pdf, FAUCETS_E_2026.pdf, SHOWER ENCLOSURES_E_2026.pdf, SHOWER TRAYS_E_2026_.pdf, T008_ Price List Sira 2027_ EN-FR_IT_v03.xlsx, Tarifa Sira 2027 - T008 (Novembre 26).pdf.
Suite : contrôler les pages et la date T008. Produire par marque un JSON local {brand: Cielo, Sanycces ou Sira, rows: tableau de reference, finishCode, option, publicPriceCents, currency EUR, taxBasis HT, pricingStatus verified, page}. Passer son chemin à node scripts/compare-public-prices.cjs. Pour Sanycces vérifier le libellé de finition historique et la référence complète. Traiter les modèles sans référence à part. Aucun import automatique. Isoler côté serveur les règles commerciales Sira historiques avant toute publication. Tester les trois parcours sur projet jetable. Conserver les deux sections de passation lors de la fusion avec #236.
Dernier commit avant ce point : 22b9bb423e2648d747101ca548bf7bca64c85966. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

Inventaire docs/tarifs-a-verifier.md généré depuis les trois packs ci-dessus. Liste les six clés Cielo et numéros de lignes, 143 modèles Sanycces et codes T006. node tests/compare-public-prices.cjs repassé. Prochaine action inchangée : obtenir les sept fichiers autorisés, commencer par les lignes Cielo indiquées. Aucune intervention sur Render.
Dernier commit avant ce point : 4542be042c70acfcd53b91aaa058cdf372ec5140. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Sira T008 · pièces reçues
Les sept fichiers ci-dessus sont désormais disponibles dans les pièces jointes privées, avec suffixes (1) pour les deux Cielo. Ne plus utiliser le transfert.
T008 Excel PRICE LIST et Tarifa T008 pages imprimées 5–13, regroupement par SKU COL et largeur. 12 110 SKU uniques. 77 références tarifaires T006 sur 77 changent, toutes confirmées par le PDF et l’Excel, 5 569 SKU exacts couverts. Les 86 autres groupes Excel seuls sont listés dans unconfirmed. Option VL1 confirmée. Date précise non indiquée. staging/sira-t008.json hors public, sans activation. node tests/sira-t008-stage.cjs réussi. Aucun changement Render.
Suite : ne basculer le lecteur Sira qu’après validation de la date, de la fiscalité et des groupes non confirmés. Contrôler les codes Cielo par libellé et EAN.
Dernier commit avant ce point : 66d9b6aea1455051767a9af4c00c554e6414e8d2. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Cielo
pricelist_25(1)(1).xlsx comparé au pack par ligne (10 416 montants identiques, ligne 3418 doublon exact de 3440). PDF pricelist_25(1).pdf pages fichier 101,155,289–290,341–342,559. 12 clés rétablies, 0 montant modifié. ELLATSF Pomice ligne 1190 déjà présente en PM ligne 1181, même EAN. Corrections uniquement pour cette édition. node tests/cielo-33-review.cjs réussi sur les 13 cas avec refus des doublons. Aucune action Render. Suite : tester avec #236, adapter les tests historiques du nombre de lignes et du cas ELLATSF puis traiter les variantes Sanycces.
Dernier commit avant ce point : 07a58717068e6e9240947841774ffc0ca2aefe1e. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Sira · nouvelle consigne d’application immédiate
Le configurateur de cette branche utilise désormais le T008 sans temporisation. Aucun déploiement Render, aucune réécriture de projet. La date officielle précise reste inconnue. public/sira-configurator.js et public/sira_tariff_2027.json, retrait des conditions Sira codées en dur dans public/app.js et public/sira_tariff_2024.json. node --check des deux JS et node tests/sira-t008-live.cjs réussis sur 5 544 configurations, 25 compléments disponibles. AR1 120 + 2 SP1 + bonde VL1 = 2 070 € HT. Suite : recette du devis isolé et options Sanycces.
Dernier commit avant ce point : 2d7cbbc10ee40f391989f9b2425c320340d47754. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Sanycces 2026
Trois PDF privés fournis. public/sanycces-catalogue.json enrichi de 4 152 références, 925 FAUCETS, 901 ENCLOSURES et 2 326 TRAYS, sans changer les 176 variantes historiques. Prix catalogue en euros traités comme publics HT selon le périmètre demandé, fiscalité fournisseur à reconfirmer. public/sanycces-configurator.js et public/app.js : assemblage avec corps, options et accessoires. node tests/sanycces-2026-prices.cjs et node --check des deux JS réussis. Parcours navigateur non confirmé. Aucune intervention Render. Suite : compléter l’inventaire des modèles non rapprochés, vérifier les photos réelles et les grilles Single Custom.
Dernier commit avant ce point : f9495cdd421e30e63397b7bebfdad5a54c94dd24. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Recette croisée et reste à vérifier
docs/tarifs-a-verifier.md actualisé avec 17 modèles Sanycces et 86 groupes Sira hors PDF. Tests compare-public-prices, sira-t008-stage et sira-t008-live réussis. Fusion locale app.js et cielo-configurator.js avec #236, tests exact-brand-project, cielo-irsap-normal-catalogue et cielo-33-review réussis. public/app.js masque les coûts non confirmés et public/sira-configurator.js refuse un changement de projet. Pas de modification Render. Suite : vérifier le kit WC Sbordoni demandé et finir la validation navigateur sur machine équipée.
Dernier commit avant ce point : 1219675028863e93af3b8a719d014df2c9f2599a. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Sbordoni · fixations obligatoires
Listino Sbordoni_EST_2023.pdf dans la bibliothèque privée, pages fichier 18, 31, 46, 55 et public/catalog_sbordoni_1.json. public/sbordoni-wc-configurator.js sélectionne SBKITWC ou SBKIT33/44 pour 5033, l’affiche dans le total, puis ajoute un seul enfant lié. Le libellé générique SBKITWC est appliqué aux suspendus selon la consigne de Julien. Aucun kit lavabo. node --check public/sbordoni-wc-configurator.js et node tests/sbordoni-wc-fixings.cjs réussis, 20 cuvettes et 2 cas sans kit en mémoire. Aucun changement Render ni projet existant modifié. Suite : sur instance isolée contrôler le devis 5033 puis 9020, doubler la quantité, vérifier 2 jeux et le PDF.
Dernier commit avant ce point : 2da95f2265dbc4ae2c12308bd684ef75202e3783. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Reprise Gilbert · dernier contrôle
L’échec Release validation du 8eb8e40 provenait du test Sira qui chargeait encore le tarif 2024 sans contexte projet. tests/v11.57-regression.test.js utilise le T008 et un projet isolé. Le cas de régression pigment et URL après échec de prévisualisation passe localement. Vérifier le nouveau run Release validation de la PR #237 avant toute fusion.
En parallèle la recette Chromium #236 a réussi sur ef8ab5a (run 49513766969), 1440 et 390 px, projet éphémère, IRSAP synthétique et vrai pack Cielo. Cette recette ne valide pas les nouveaux tarifs #237. Prochaine action : reprendre le modèle de tests/cielo-irsap-normal-browser.cjs de #236 pour créer tests/tarifs-studio-browser.cjs sur #237, tester ajout et devis pour les quatre marques. Aucun changement Render.
Dernier commit avant ce point : 8eb8e4006ad0a283a1768f190d9e885ff0c29502. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.

## Recette Studio
Ajout du workflow recette-tarifs et de tests/tarifs-studio-browser.cjs. Recherche exacte dans le configurateur Cielo, protection des fixations et corps obligatoires dans public/app.js, public/sbordoni-wc-configurator.js, public/sanycces-configurator.js et public/cielo-configurator.js. Vérifications de syntaxe JS réussies. Prochaine action : relever les résultats Chromium et PDF du workflow sur 1440 et 390 px, corriger tout écart. Aucun changement Render.
Dernier commit avant ce point : 25b19c629a9694de5d1b7da7b01d7a8272ebc082. Tête actualisée par git rev-parse origin/lot2-tarifs-publics.
