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

## Audit catalogue et médias — 9 décembre 2026

- Lecture en lecture seule depuis `main` (base `5bc73015a37b99e8160ae4b2a77a4d47d5108473`).
- Tarif Alpi : 3 041 lignes, 3 041 références uniques et 1 314 bases de modèles. Le fichier ne contient aucune photo par ligne. Tous les prix sont HT ; `purchaseDiscount=55` sur les lignes.
- Source tarifaire déclarée : « ALPI Tarif général France · 1er mars 2025 ». La page officielle de téléchargement liste le Catalogue Général 2025 et les brochures Samon, Roman et Steel'e 2026 ; aucune grille 2026 n’a été identifiée dans les sources consultées. L’interface affiche le millésime 2025.
- Index officiel des produits : 821 fiches avec une image chacune. Le rapprochement exact donne 356 références tarifaires ayant une fiche au même SKU ; après dédoublonnage prudent, 342 ont une image non ambiguë (337 par identifiant fabricant + référence, 5 par référence seule avec une image unique). 14 références restent ambiguës ; aucune image ne sera choisie pour elles. Les 117 rapprochements par base modèle seulement ne serviront pas d’image.
- Exemple : `AC126CR` → `AC 126 CR` (image officielle exacte). `AC126BR` n’a pas de photo exacte dans l’index ; la photo Chrome n’est jamais utilisée pour le vieux bronze.
- Corps/façades : 21 tables officielles dans `alpi_rough_in_sources.json`. Huit contiennent une référence modèle liée et un corps tarifé ; aucune collision de corps n’est observée parmi les correspondances importées. Les relations sont proposées comme compatibles et restent optionnelles. Sans relation vérifiée, l’utilisateur doit confirmer manuellement les besoins avant l’ajout.
- `public/catalog_manifest.json` charge déjà `alpi_catalog_2025.json` (3 041 lignes) dans le catalogue et les filtres. Le manque identifié était l’absence du parcours Alpi.
- Sources officielles : [catalogues Alpi](https://alpirubinetterie.com/fr/download/), [produits Alpi](https://alpirubinetterie.com/fr/produits/) et Catalogue Général 2025. Les brochures 2026 de nouveautés ne fournissent pas, dans les éléments repérés, une nouvelle grille de prix France.

## Implémentation sur la branche

- Version de travail/déployée : V11.64.112. La version V11.64.112 est maintenant servie en production.
- Nouveau parcours : filtres collection/catégorie/recherche, grille paginée de modèles, choix de finition/référence exacte, prix HT du tarif 2025 et ajout au projet.
- Les photos sont chargées en différé. Elles ne s’affichent qu’avec une référence exacte et un identifiant officiel concordant, ou si cette référence n’a qu’une seule image officielle. L’absence de photo n’empêche pas d’utiliser le tarif.
- Étape « Vérifier les corps et façades » avant ajout : seules les relations provenant des tables Alpi sont affichées ; les composants ne sont jamais ajoutés automatiquement. Si la table ne confirme rien ou ne répond pas, l’ajout exige une confirmation manuelle.
- Ajout des éléments liés au produit en tant que composants accessoires, avec lien au produit principal ; aucun projet client n’a été ouvert ou modifié.
- Fichiers applicatifs modifiés : `public/alpi-configurator.js` (nouveau), `public/alpi-configurator.css` (nouveau), `public/app.js` (launcher et ajout), `public/index.html` (chargement CSS/JS), `package.json` (version).
- Fichier de passation : `docs/reprise-alpi.md`, tenu à jour sur la branche. Branche : https://github.com/julien84000/hydropolis-studio-v3/tree/feat/alpi-configurator-2026-12-09
- Contrôle navigateur effectué sur l’URL Render après déploiement : titre V11.64.112, catalogue Alpi ouvert, recherche AURA, fiche AUO301, photo exacte et prix tarifaire affichés. Le contrôle corps/façades répond avec absence de relation confirmée et demande une vérification manuelle ; aucun ajout au projet n’a été effectué.
- Pas de fusion ni déploiement.

## PR, fusion et mise en ligne — 9 décembre 2026

- PR #170 : https://github.com/julien84000/hydropolis-studio-v3/pull/170 — fusionnée en squash après autorisation de Julien.
- Commit `main` : `44ec84791c59b8d43b4150917e0a58a616f1eb56`.
- Service Render : `hydropolis-studio-v3`, dépôt et branche `main` corrects, auto-deploy actif.
- Déploiement `dep-dcci00u7bikc738njdlg` terminé avec statut `live`. Build Render configuré par `npm install && npm run build`, résultat du déploiement réussi.
- Vérification navigateur sur https://hydropolis-studio-v3.onrender.com/ : titre `Hydropolis Studio V11.64.112 · Render`; configurateur Alpi accessible. Recherche « AURA » → modèle `AUO301`, photo exacte et tarif HT de 3 019,00 € (tarif 2025) visibles. « Vérifier les corps et façades » signale qu’aucune relation n’est confirmée dans les tables importées et exige une confirmation manuelle. Nous avons fermé le configurateur sans cliquer sur « Ajouter au projet » ; aucun projet n’a été modifié.
- Contrôle effectué dans une session de navigateur déjà connectée, pas de test à froid, pas de mesure de performance, pas de vérification exhaustive de toutes les références/accessoires. Le build Render est passé ; aucune mesure de couverture fonctionnelle complète n’a été lancée.

## Limites confirmées et prochaine action exacte

- Le configurateur s’appuie sur le tarif France du 1er mars 2025 ; aucune grille 2026 France n’a été identifiée dans les sources officielles consultées. Vérifier ce millésime avant de s’appuyer sur ces prix pour une commande.
- Les images restent volontairement absentes quand une correspondance exacte de finition n’est pas confirmée. Pour les modèles sans relation d’accessoires dans les 21 tables importées, consulter la fiche Alpi avant tout ajout.
- Prochaine action exacte : obtenir le dernier tarif officiel France et les tableaux de compatibilité complémentaires auprès d’Alpi, puis mettre à jour le catalogue si les sources confirment un changement.
