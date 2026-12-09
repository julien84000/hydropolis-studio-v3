# Passation Alpi — Hydropolis Studio

## État initial — 9 décembre 2026

- Dépôt : julien84000/hydropolis-studio-v3
- Branche : feat/alpi-configurator-2026-12-09, créée depuis main après la mise en ligne V11.64.111.
- Base main : 5bc73015a37b99e8160ae4b2a77a4d47d5108473.
- Demande de Julien : créer un configurateur Alpi sur le modèle des autres marques de robinetterie ; conserver références, prix, finitions et accessoires exacts.
- Aucun code applicatif Alpi n’est repéré dans public/brand-configurators.js sur main.
- Main contient déjà trois sources Alpi préparées :
  - public/alpi_catalog_2025.json : 3 041 lignes tarif uniques, 1 314 bases produit, tarif général France du 1er mars 2025 ; prix HT ; remise achat 55 % sur toutes les lignes ; 0 photo renseignée dans les lignes.
  - public/alpi_official_products.json : 821 produits officiels avec identifiant, référence, collection, URL, titre et image.
  - public/alpi_rough_in_sources.json : 21 tables d’association corps d’encastrement / composants, provenant des listes officielles Alpi.
- Le référentiel tarif expose notamment 12 libellés de finition et 10 codes de finition ; les codes du tarif et les noms/URLs des produits officiels doivent être rapprochés avant de construire les choix d’interface.
- Source officielle consultée : https://alpirubinetterie.com/download/ — page Download listant le Catalogue Général 2025 et des brochures Samon/Roman/Steel’e annoncées comme nouveautés 2026. Aucune liste tarifaire 2026 n’a été identifiée dans cette première vérification.
- Le site officiel des produits : https://alpirubinetterie.com/catalogo-prodotti/

## Mesures et contrôles déjà effectués

- Inventaire de code sur main : public/brand-configurators.js ne contient pas de configurateur Alpi ; l’app ne semble donc pas encore brancher les fichiers Alpi préparés à une interface dédiée.
- Comptages calculés sur les fichiers du dépôt, sans modifier de projet : 3 041 références tarifaires distinctes, 1 314 bases, 821 fiches/photos officielles, 21 tables de corps encastrés.
- Aucun test n’a été lancé à cette étape ; aucun code applicatif n’a été modifié.
- Pas de contrôle de couverture référence/photo/accessoire effectué à ce stade. Pas de PR, fusion ou déploiement.

## Prochaine action exacte

Mesurer la couverture entre les 3 041 références tarifaires et les 821 fiches officielles ; comparer normalisations de références sans fusionner des variantes ; vérifier les finitions par collection au catalogue officiel 2025 et dans les brochures officielles 2026 ; établir les relations sûres entre articles encastrés et leurs corps/components depuis les 21 tables. Ensuite, implémenter l’interface Alpi à partir des données déjà présentes, en gardant les prix clairement datés 2025 tant qu’aucun tarif plus récent n’est fourni ou trouvé.


### Précision sur les doublons de l’index photo

- L’index officiel répète parfois une même référence avec plusieurs fiches/images. Après dédoublonnage par référence et rapprochement avec `officialProductId`, 342 références tarifaires disposent d’une image officielle non ambiguë (337 par ID fabricant, 5 par référence seule avec une seule image). 14 références restent ambiguës malgré le même code : aucune image ne sera montrée pour celles-ci.
- Le tarif et l’interface restent disponibles indépendamment du chargement de l’index photo.
- Contrôle corps/face : les 21 tables n’ont aucun conflit de corps pour une même base parmi les compatibilités importées ; 8 tables seulement ont un corps tarifé et une base liée au tarif. Les relations sont facultatives dans l’UI et les cas non documentés sont signalés sans inventer de compatibilité.
- Inspection de l’application : `public/catalog_manifest.json` charge déjà `alpi_catalog_2025.json` (3 041 lignes). L’entrée Alpi existe donc dans les filtres/catalogue ; le manque est l’absence de parcours de configuration Alpi dans l’interface.
