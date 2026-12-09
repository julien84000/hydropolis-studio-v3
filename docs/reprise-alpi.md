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

- Version de travail : V11.64.112. La production n’a pas changé et reste V11.64.111.
- Nouveau parcours : filtres collection/catégorie/recherche, grille paginée de modèles, choix de finition/référence exacte, prix HT du tarif 2025 et ajout au projet.
- Les photos sont chargées en différé. Elles ne s’affichent qu’avec une référence exacte et un identifiant officiel concordant, ou si cette référence n’a qu’une seule image officielle. L’absence de photo n’empêche pas d’utiliser le tarif.
- Étape « Vérifier les corps et façades » avant ajout : seules les relations provenant des tables Alpi sont affichées ; les composants ne sont jamais ajoutés automatiquement. Si la table ne confirme rien ou ne répond pas, l’ajout exige une confirmation manuelle.
- Ajout des éléments liés au produit en tant que composants accessoires, avec lien au produit principal ; aucun projet client n’a été ouvert ou modifié.
- Fichiers applicatifs modifiés : `public/alpi-configurator.js` (nouveau), `public/alpi-configurator.css` (nouveau), `public/app.js` (launcher et ajout), `public/index.html` (chargement CSS/JS), `package.json` (version).
- Fichier de passation : `docs/reprise-alpi.md`, tenu à jour sur la branche. Branche : https://github.com/julien84000/hydropolis-studio-v3/tree/feat/alpi-configurator-2026-12-09
- Tests automatiques et parcours navigateur : non lancés. Revue statique du câblage et des règles effectuée ; le parcours réel dans l’application reste à vérifier.
- Pas de fusion ni déploiement.

## PR et mise en ligne

- PR #170 : https://github.com/julien84000/hydropolis-studio-v3/pull/170 — version proposée V11.64.112, basée sur la V11.64.111.
- Le 9 décembre 2026, Julien a autorisé la mise en ligne.
- Le contrôle local `node --check public/alpi-configurator.js` passe. Aucun test automatisé ni parcours navigateur n’a été exécuté.
- Le connecteur Render indique qu’aucun espace de travail n’est sélectionné. Conformément à sa règle d’accès, ne pas fusionner la PR ni déclencher le déploiement avant que Julien ait choisi l’espace, puis vérifier le service, la branche liée et le déploiement actif.
- L’application en production reste V11.64.111 tant que cette étape n’est pas débloquée.

## Prochaine action exacte

Julien choisit l’espace Render parmi les options retournées par `list_workspaces`. Ensuite vérifier le service Hydropolis Studio et sa stratégie auto-deploy, fusionner la PR #170 sur `main`, suivre le déploiement jusqu’à l’état `live`, puis ouvrir le configurateur Alpi en ligne sans modifier de projet.

## Refonte visuelle (V11.64.113 proposée)

- Repart de V11.64.112 (`44ec84791c59b8d43b4150917e0a58a616f1eb56`), la version vérifiée en ligne avant la refonte.
- Parcours visuel inspiré de Hotbath : collections illustrées, catégories et modèles avec recherche, puis pastilles de finition et sélection de la poignée quand le tarif distingue plusieurs variantes. Les 3 041 lignes HT sont conservées. Portofino PO177, par exemple, est présenté comme un modèle, avec cinq finitions et quinze combinaisons tarifées.
- Sources : [produits Alpi France](https://alpirubinetterie.com/fr/produits/) et médiathèque publique du site officiel. Ajout de 97 associations photo–référence dont 87 nouvelles par rapport à l’index précédent (429 exactes au total contre 342). Le générateur exige un code complet de référence dans le fichier, corroboré par le filtre officiel ou par le titre du média, et met de côté les conflits. 33 photos de collection sont indexées. Ces photos de collection ne servent pas à illustrer une référence.
- 382 des 1 030 groupes de modèles disposent d’une photo exacte ou d’une photo officielle du même modèle clairement signalée comme indicative. Le nombre dépend des variantes réellement publiées ; les modèles sans visuel vérifiable restent sans photo. Les aperçus indicatifs ne sont ni copiés dans un projet, ni repris dans son export.
- La simulation de finition n’est pas activée. Si elle est ajoutée ensuite, réutiliser exclusivement une photo du même modèle et de la même configuration, sans recolorer les poignées, et garder le statut « Simulation de finition · indicative » distinct d’une photo fabricant.
- Vérification Chromium sur instance isolée : ouverture depuis Catalogue → Alpi → Portofino, changement de finition et de poignée, conservation du prix et de la référence, contrôle des accessoires, et ajout de la variante exacte sans enregistrer son aperçu indicatif. URLs d’images isolées dans le test UI, et rendu de plusieurs images officielles contrôlé séparément à partir des fichiers récupérés.
- Aucun projet réel modifié. PR à relire avant publication.

## Rapprochement visuel des collections Alpi (V11.64.114)

- Base V11.64.113, PR #171. Le cas montré par Julien est le modèle London `LO41L163DCR` (1 315 € HT) : Alpi affiche la partie externe `LO ELV163D CR`, mais son visuel officiel est nommé `LO41L163D_F`. La photo est donc disponible en aperçu indicatif, sans substituer la référence vendue ni associer cette photo au devis ou au dossier.
- 33 pages françaises de collection, le catalogue général et les 30 pages de la médiathèque publique ont été recoupés hors ligne. Les cas Fred (suffixe de matériau fixe, métal variable ; longueurs 150/250 séparées) et Le Grand (finitions d’un même accessoire) restent indicatifs. Aucun rapprochement sur un nom de produit approximatif, ni entre collections ; un dessin de fabricant reste identifié comme tel.
- Couverture de navigation : 484 / 1 030 groupes tarifés illustrés, contre 382 (+102) ; London 43/48, Le Grand 58/63, Fred 53/130. 429 SKU ont toujours une photo exacte admissible dans un dossier. Les autres absences ne sont pas comblées artificiellement : Alpi peut présenter la partie visible sous un autre code ou ne publie pas une correspondance vérifiable dans les sources consultées. Une référence tarifée reste commandable selon les règles commerciales existantes, même sans photo. Aucune simulation activée.
- Reproduction : `python scripts/refresh-alpi-product-media.py <captures-pages-fr> <captures-media-json>`. Les captures ne sont pas nécessaires en production ; seule la table statique est lue, aucune requête de recherche chez Alpi au clic.

## V11.64.115 — Familles du site Alpi et corps d’encastrement

- Base : `main` V11.64.114. Les sept photos Chrome London étaient déjà présentes dans l'index et dans les données en production. Le défaut était la pagination : les sept colonnes étaient aux positions 27 à 33, avec une coupure après 30. Les sept JPEG officiels ont répondu HTTP 200 et sont distincts.
- Lecture des 33 pages françaises de collection et de leurs titres de sections : 86 sections appariées à des références tarifées. Le bouton « Colonnes de douche (7) » restitue les sept modèles London dans l’ordre Alpi et sur la même grille. Une collection de taille normale s'affiche désormais jusqu'à 60 modèles avec chargement différé des photos.
- Les 21 tables officielles Alpi lavabo et douche restent le référentiel des compatibilités. La fiche du modèle propose automatiquement les relations vérifiables, y compris les codes hors tarif. Les éléments dont la référence et le tarif sont confirmés sont sélectionnables ; rien n’est ajouté sans choix. Les relations sont aussi affichées depuis le corps vers ses façades déclarées compatibles.
- 285 références historiques rapprochées d’une façade explicitement mentionnée par les tables, dans 8 collections. Le rapprochement est fondé sur la référence du fichier photo de la façade. Il sert à indiquer le corps et à proposer un aperçu de la façade, mais pas à conclure que le corps doit être acheté en sus. Exemple London : `LO41L163DCR` → façade `LO ELV163D CR` → corps `INC1L163D`, tableau douche p. 10. Le corps est absent du tarif importé, donc pas de ligne ni de prix inventés. Le devis reste inchangé pour les assemblages ; aucune photo indicative n’est exportée.
- 512 groupes tarifés illustrés (484 précédemment) ; 429 associations de finition exacte. Aucune modification du tarif ou des codes de commande. Pour reproduire les deux index : `python scripts/refresh-alpi-sections.py <page-fr-produits.html> <pages-fr-collections/>`.
