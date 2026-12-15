# Reprise Gilbert · Hydropolis Studio

## État réel
- Production à l’ouverture de ce chantier : base du correctif catalogue #234, `31c6858202f4e6ee802f1bd595ee947eb5d8faba`. Toujours vérifier le commit Render réellement Live avant toute mise en ligne.
- Brouillon [#236](https://github.com/julien84000/hydropolis-studio-v3/pull/236), branche `feat/catalogue-listes-cielo-irsap`, premier commit du correctif `69806fdeaccbace0467691bdcf8c4ef7cbb801c4`.
- IRSAP : le clic sur le fabricant ouvrait directement le configurateur. Cielo : le résultat ne contenait que le bouton configurateur. Dans #236, les deux marques ouvrent des cartes catalogue normales, 32 références affichées par page, avec recherche, collection, catégorie, type et finition. Le configurateur reste un accès secondaire.
- IRSAP : endpoint liste sous authentification, champs achat non retournés. Prix et éco-contribution séparés, revérifiés sur le serveur à l’ajout. Ne pas importer de nouveau tarif pour tester cette fonctionnalité en production.
- Cielo : reprendre le pack public existant et ses preuves par SKU, chargé seulement à l’ouverture de la marque. 10 403 lignes tarifaires ajoutables et 13 ambiguës non chiffrables. Étiqueter les photos de modèle comme illustratives pour les finitions ; ne pas inventer les visuels manquants.
- La PR IRSAP guidée [#235](https://github.com/julien84000/hydropolis-studio-v3/pull/235) est distincte. Préparer ensuite une réintégration par rebase/merge propre : elle touche aussi `irsap-catalogue-server.js`, ne pas écraser le point de terminaison de liste ni la migration privée des dimensions. Portage de #235 et import manuel exclus de ce brouillon.

## Vérification à faire dans Work
1. Ouvrir le dépôt `julien84000/hydropolis-studio-v3`, récupérer `main` et la branche existante, vérifier le diff de #236. Poursuivre cette branche, pas de réécriture ni nouveau dépôt. Ne pas mélanger les autres lots de marques.
2. En local seulement, `npm ci`, `node --check public/app.js`, `node tests/cielo-irsap-normal-catalogue.cjs`. Puis lancer la validation générale `npm run build`.
3. Sur un serveur de test et un projet fictif, ouvrir « Catalogue » et cliquer IRSAP, puis Ceramica Cielo : les listes doivent apparaître sans lancer de configurateur, avec 32 cartes, page suivante, filtres et retour à une autre marque. Test reproductible :
   `IRSAP_PRIVATE_FIXTURE=/chemin/fichier-local-autorise.json.gz CHROMIUM_PATH=/chemin/chromium node tests/cielo-irsap-normal-browser.cjs`
   Le test lance son propre serveur et sa base temporaire, utilise un compte fictif et ne contacte pas Render. Le fichier IRSAP doit être le paquet local autorisé par Julien, jamais envoyé sur GitHub ou ailleurs ; si le paquet n’est pas accessible à Work, tester la liste avec données de recette et indiquer la limite.
4. Cas réels : IRSAP `SEG050F01A401NNN` doit s’ajouter au projet (2 963,15 € HT produit + 1,75 € HT éco distincte). Cielo `SHCOLAT40 LN` doit s’ajouter à 725 € HT, avec sa fiche et l’image du modèle, finition illustrative. Contrôler aucune remise achat ou donnée client dans les réponses/exports publics.
5. Mesurer le délai entre le clic fabricant et les premières cartes sur une ouverture à froid, puis à chaud, mobile et bureau. Confirmer l’absence de rechargement du catalogue IRSAP entier dans le navigateur, la sélection par référence exacte et l’absence de régression des autres marques. Ne pas prétendre avoir testé les images à distance si le réseau était simulé.
6. Si un correctif est nécessaire, le faire sur la branche existante ; noter exact SHA, commandes et résultats dans ce fichier et la PR. Laisser le brouillon non fusionné et ne rien déployer sans consigne explicite. Avant une publication autorisée, vérifier CI, conflits, version/cache et la version réellement en ligne.

## Limites du lot
La liste de chaque marque est accessible depuis son bouton, son filtre ou une recherche préfixée par le nom de la marque. Depuis l’intégration décrite ci-dessous, les références exactes Cielo et IRSAP sont aussi recherchées dans « Toutes les marques » ; la recherche textuelle libre inter-marques ne constitue pas un index fédéré exhaustif. Pas de changement tarifaire, de contenu documentaire ou de migration de données. Le dépôt ne contient pas le tarif privé IRSAP.

## Vérifications faites avant passation
- `node --check public/app.js` et `node tests/cielo-irsap-normal-catalogue.cjs` réussis sur le code exact du lot (pagination, recherche SKU, filtres, tarifs HT, aucune donnée d’achat).
- Sur le vrai Studio isolé, le parcours bureau IRSAP a chargé les cartes, tourné la page, trouvé l’article exact et l’a ajouté au projet avec éco-contribution séparée. Le parcours Cielo a chargé sa liste et trouvé le SKU affiché à 725 € HT (sans centimes pour une somme entière). L’assertion du test a été corrigée en conséquence. La recette de bout en bout complète, y compris mobile, reste à reconfirmer sur le dernier état de la branche.

## Intégration de #235 sur #236
Production observée V11.64.166. Aucun changement Render. Fusion des deux blocs concurrents du serveur, maintien de #234 et de la pagination. Fichiers repris de #235 : irsap-catalogue-server.js, public/irsap-configurator.css, public/irsap-configurator.js, scripts/irsap_dimensions_private.py, tests/irsap-dimensions.cjs, tests/irsap-guided-browser.cjs.
Tests réussis : node tests/irsap-dimensions.cjs, node tests/cielo-irsap-normal-catalogue.cjs et node --check sur public/app.js et public/irsap-configurator.js. Aucune migration lancée. Suite : mutualiser les cartes pour la recherche exacte toutes marques.
Dernier commit avant ce point : 36e08001796837d41b8363956f051e7e056a002a. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

Recherche exacte toutes marques dans public/app.js, public/cielo-configurator.js et irsap-catalogue-server.js. Cartes partagées, annulation des requêtes périmées. node --check public/app.js et node tests/cielo-irsap-normal-catalogue.cjs passent avec cas exacts et partiels. Suite : recette isolée sur les deux largeurs. Aucun changement Render.
Dernier commit avant ce point : bb70f15fdb2609e0e8e627b8c7ecd54bd5671cc9. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

## Recette partielle
public/app.js utilise le même libellé de puissance que le configurateur. node tests/exact-brand-project.cjs réussi sur cartes avec stockage simulé, Cielo SHCOLAT40 LN, refus ELLATSF, IRSAP témoin avec éco et changement de projet. Tests dimensions et catalogue relancés avec succès. node --check tests/exact-brand-cards.cjs réussi. Aucun changement Render.
Prochaine action : sur une machine avec Chromium, définir CHROMIUM_PATH et lancer node tests/exact-brand-cards.cjs puis node tests/irsap-guided-browser.cjs (390 et 1440). Ici le lanceur existe mais son binaire est absent. Terminer avec IRSAP_PRIVATE_FIXTURE hors dépôt et node tests/cielo-irsap-normal-browser.cjs en local isolé. Vérifier aussi la recherche toutes marques dans le Studio complet. Ne pas fusionner #235 une deuxième fois. Conserver les deux journaux de passation en intégrant #237.
Dernier commit avant ce point : 84918e352c42cef25c6f88dec9c9c16fd8680702. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

## Compatibilité #237
Fusion locale sans conflit de public/app.js et public/cielo-configurator.js. Tests node tests/cielo-irsap-normal-catalogue.cjs et node tests/exact-brand-project.cjs réussis seuls puis combinés avec #237. ELLATSF débloqué à 646 € après correction, cas non chiffré testé séparément. node --check tests/exact-brand-cards.cjs réussi. Aucun changement Render. Suite : lancer la recette Chromium ci-dessus dans un environnement équipé, puis réunir les deux journaux docs/reprise-gilbert.md.
Dernier commit avant ce point : b600fb29cc5b3e74917d4c4b775ffba8e56001b3. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

## Recette automatisée
GitHub Actions Release validation avait échoué sur le test du rail IRSAP, qui attendait encore Configurateur et omettait fillSelect. node tests/irsap-catalogue-rail.cjs et node --check tests/cielo-irsap-normal-browser.cjs OK. Ajout du workflow de recette catalogue Chromium en lecture seule et du scénario toutes marques sur données IRSAP synthétiques. Aucun changement Render. Suite : contrôler les résultats GitHub Actions pour ce commit.
Dernier commit avant ce point : 4616148ab7091a3623ff5e9236db100a912e2f9f. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

## Validation générale
La recette catalogue 49513766969 est verte en 390 et 1440 px, avec le serveur Studio isolé (IRSAP témoin). npm test et npm run build ont réussi. L’ancienne simulation tests/sanycces-navigation-browser.cjs ne fournissait pas la session désormais requise par valuesFor. Session déconnectée ajoutée au contexte du test, node --check OK. Aucune action Render. Vérifier la suite de Release validation.
Dernier commit avant ce point : ef8ab5a3cd4d100eaeac59269801d2ca2649a877. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

Recette catalogue Chromium 390 et 1440 réussie (49514421751). Validation générale bloquée au clic Sanycces, sélecteur typeFilter absent du DOM de test. Ajout du sélecteur dans tests/sanycces-navigation-browser.cjs, node --check OK. Relancer la validation complète. Render inchangé.
Dernier commit avant ce point : 0c056436d5b359f4dd97c7289a587acdb6034afb. Tête actualisée par git rev-parse origin/feat/catalogue-listes-cielo-irsap.

## Validation de reprise après Work
- Code vérifié : `3d2b2e9d6273063634ad496023a87bcc8d98c56e`. Les trois checks de ce commit sont verts : [Release validation](https://github.com/julien84000/hydropolis-studio-v3/actions/runs/49515168876), [Recette catalogue](https://github.com/julien84000/hydropolis-studio-v3/actions/runs/49515168844), [Free article and photo storage regression](https://github.com/julien84000/hydropolis-studio-v3/actions/runs/49515168835).
- Recette locale supplémentaire : navigateur Chromium du Studio isolé à 1440 et 390 px, avec les 47 629 lignes du paquet IRSAP déjà disponible localement, jamais transmis à GitHub. Les deux rails ouvrent les listes (32 cartes), la pagination fonctionne et « Toutes les marques » retrouve une seule carte pour chaque référence exacte testée. Ajout du `SEG050F01A401NNN` à 2 963,15 € HT avec éco-contribution de 1,75 € HT à part, et de `SHCOLAT40 LN` à 725 € HT avec lien de fiche fabricant. Le point de terminaison de liste IRSAP renvoie 401 sans authentification. `node tests/cielo-irsap-normal-catalogue.cjs`, `node tests/irsap-dimensions.cjs` et `node tests/exact-brand-project.cjs` réussissent aussi. Les données d’achat ne figurent pas dans la réponse catalogue.
- Reste avant une publication autorisée : valider les checks de la branche finale combinée, décider du numéro de version et du cache, vérifier la préparation du secret de dimensions côté serveur et tester les URLs d’images en conditions réelles. La recette locale bloque les requêtes externes ; ni latence de production ni migration PostgreSQL réelle ni déploiement ne sont vérifiés ici. La production n’a pas été modifiée.
