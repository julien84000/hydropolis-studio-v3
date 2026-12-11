# TDA : reprise du configurateur visuel
Base : Hydropolis Studio V11.64.136, main `4aa30767993f33a8fc891f1b9e82912af4516402`. Aucun changement de prix, de remise, ni de version. Rien n'est déployé par ce lot.

## Montage
1. Ajouter `public/tda-visual-configurator.js`, `public/tda-visual-configurator.css`, `public/tda-configurator-index.json`, `scripts/build-tda-configurator.cjs`, `scripts/apply-tda-visual.cjs`, les 2 tests et ce document.
2. Exécuter `node scripts/apply-tda-visual.cjs` à la racine. Le script ajoute l'accès direct catalogue, remplace l'ancien modal TDA inline, conserve les arguments des wrappers suivants et étend `/api/tda-tariff` à l'appel guidé avec gamme/modèle/base/plage obligatoires. La limite existante de 200 lignes est maintenue hors de ce parcours; le plafond guidé par base est de 900 (maximum compté : 855).
3. `node --test tests/tda-visual-configurator.test.cjs`. Puis test Chromium local `node tests/tda-visual-configurator-browser.cjs` avec Playwright (env. `HYDRO_CHROMIUM_PATH` au besoin). Aucun compte ni projet de production n'est créé.

## Reproduction de l’index
Depuis la racine : `python3 scripts/fetch-tda-configurator-sources.py /tmp/tda-sources` puis `node scripts/build-tda-configurator.cjs /tmp/tda-sources`. Les pages temporaires restent hors dépôt ; revoir les assemblages ajoutés ou retirés avant une publication.

## Provenance
- Prix : classeur existant `TDA_France_Tarif_Parois_Douche.026(1).xlsx`, SHA256 `fe399a4c699e47e59deb739f8d984d7a4fbf968ae970a25b2d7e8260355a83cd`, 308 546 lignes déjà intégrées. Index statique sans prix, 1 033 groupes de base avec plages numériques. Le prix exact de chaque élément arrive seulement après choix de sa base; aucune interpolation ni multiplication d'un élément pour simuler un assemblage complet.
- Géométrie et correspondances : pages [TDA](https://www.tda.it/en/shower-enclosures/) par collection/modèle, rubrique PROVIDED INSTALLATIONS, photos/légendes et caractéristiques. L'index revérifie 233 assemblages en 20 collections, couvrant 123 des 124 modèles tarifés ayant des cotes numériques. Installation → ouverture → cotes et minima/maxima → collections compatibles → assemblage → référence(s). Éclatement des cotes doubles (+, x, /) par axe, plages conservées et testées sans combler les trous entre codes.
- La cote de passage utile n'est pas assimilée à la largeur de pose ; la hauteur ne filtre que lorsqu'elle est vérifiée dans le tarif ou spécifiée en valeur fixe par la page modèle. Les suppléments ou dimensions hors tarif restent à confirmer par le fabricant. Pour une composition multi-éléments, vérifier le sens des pièces d'après le schéma.
- Les profils et verres sont limités à leurs codes communs aux éléments choisis. Le code exact fournisseur (y compris les codes DX/SX dans la sélection quand le classeur l'indique) est conservé. Chaque élément est ajouté avec son prix HT et les documents associés, sans substitution et sans double compte.
- Cas non chiffrables : **12GRADI**, non tarifé dans le classeur ; **EL-PBAF**, porte tarifée mais le fabricant exige **EL-FB** absent du tarif. Ne pas substituer EL-F ou EL-FA. Les pièces détachées/profilés sans plage dimensionnelle ne font pas partie du parcours de composition.
- Visuels : les couvertures, schémas et liens techniques sont les URL des médias TDA sous www.tda.it, extraites des pages fabricant. Images de collection et même modèle ne prétendent pas représenter la finition choisie.
