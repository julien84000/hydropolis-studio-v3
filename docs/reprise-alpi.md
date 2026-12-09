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


## Audit catalogue et médias — 9 décembre 2026

- Lecture en lecture seule depuis `main` (base `5bc73015a37b99e8160ae4b2a77a4d47d5108473`).
- Tarif Alpi : 3 041 lignes, 3 041 références uniques et 1 314 bases de modèles. Le fichier ne contient aucune photo par ligne. Tous les prix sont HT ; `purchaseDiscount=55` sur les lignes.
- Source tarifaire déclarée dans le JSON : « ALPI Tarif général France · 1er mars 2025 ». Le site officiel liste encore le Catalogue Général 2025, et annonce les brochures Samon, Roman et Steel'e 2026. Aucune nouvelle grille de prix 2026 n'a été identifiée dans les sources consultées : l’interface doit afficher clairement le millésime 2025.
- Index officiel des produits : 821 fiches avec une image chacune. Rapprochement normalisé exact référence ↔ référence : 356/3 041 ; rapprochement sur base modèle seulement : 117 de plus. Seuls les 356 matchs exacts autorisent un visuel de variante ; les autres restent sans photo exacte.
- Exemple vérifié : `AC126CR` → `AC 126 CR` (image officielle), tandis que `AC126BR` n’a pas de photo exacte dans cet index. La photo Chrome ne sera pas substituée à celle du vieux bronze.
- Corps/accessoires : 21 tables officielles dans `alpi_rough_in_sources.json`; seulement 8 tables contiennent une référence base correspondante au tarif importé, avec leur corps au tarif. Les liaisons manquantes restent « à vérifier », pas « aucun accessoire nécessaire ».
- Sources officielles consultées : page [catalogues Alpi](https://alpirubinetterie.com/fr/download/), archive produits [Alpi](https://alpirubinetterie.com/fr/produits/) et Catalogue Général 2025. Aucune modification de projets client.
- Tests lancés : aucun à ce stade. Navigateur : parcours Alpi pas encore rejoué.
- Fichiers modifiés : uniquement cette passation jusqu’ici ; pas encore de code d’application.
- Prochaine action exacte : implémenter le navigateur collection/catégorie/modèle/finition sur le tarif Alpi déjà chargé, relier les seules photos et compatibilités exactes, puis relire l’intégration avant la PR.
