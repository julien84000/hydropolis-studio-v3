# Harmonisation visuelle des configurateurs

Inventaire initial relevé sur Hydropolis Studio V11.64.182, à partir des scripts et styles chargés dans l’accueil Studio. Un moteur peut servir plusieurs marques et une marque peut garder plusieurs parcours distincts. La migration ne remplace ni les médias fabricant, ni les filtres dédiés, ni les conditions de devis.

## Progression par parcours

| Lot | Entrées | Statut / contrôle |
|---|---|---|
| Référence visuelle | Gessi Area Pro | Conservé sans modification. Palette, sélection et rythme des cartes à reprendre, pas son arborescence sur les autres marques. |
| Pilote #256 | Cielo, IRSAP | Deux dialogues harmonisés. Retour d’étape explicite, sans fermeture ; sur IRSAP, mode de chauffage conservé en quittant un modèle. |
| Extension 1 | 41zero42, Florim, CEDIT, Marazzi, Fioranese, WOW Design | Deux moteurs, six entrées ; styles des cartes, champs et états actifs. Galerie, recadrage des images et contrôles inchangés. |
| Extension 1 | TDA, Samo | Habillage du conteneur partagé et contrastes des états. Pictogrammes, mesures, compatibilités et conditions commerciales inchangés. |
| Extension 3 | Vismaravetro, Catalano, Galassia, Treemme | Styles ciblés ; conserver atlas, aides et retours, références de finitions et règles de montage. |
| Extension robinetterie | Dornbracht, Coalbrook | Habillage des dialogues spécialistes, contrastes, cartes, sélection et focus ; photos, recherche, prix et règles de montage inchangés. |
| À vérifier : robinetterie | Lefroy Brooks, Zucchetti | Lefroy : coordonner avec son entrée familles et ses références Europe. Zucchetti conserve son parcours générique actuel. |
| Extension 4 | Bette, Carrodrain, Hidrobox matrice, Sbordoni vasques et WC | Habillage visuel du moteur partagé et des deux dialogues Sbordoni. Le configurateur Hidrobox autonome est hors lot. |
| Extension spécialistes | Naxani (catalogue et modulaire), Recor, Sira, Amphora | Conteneurs, cartes, états sélectionnés et boutons harmonisés. Séquence de navigation et état des options inchangés. |
| À vérifier : baignoires / vasques / meubles | Hidrobox autonome | Plusieurs galeries et variantes autonomes nécessitent une recette séparée. |
| Extension 2 | Alpi, Clou, Hotbath, Radaway, Sanycces | Styles ciblés ; vérifier encore les variantes de parcours, notamment Sanycces et configurateurs Hotbath de secours. |
| À inventorier via l’app | Entrées issues du catalogue générique / parcours intégrés à app.js et marques sans module dédié | Ne pas confondre fiche produit, configurateur natif et lien vers un configurateur fabricant. Pas d’affirmation de couverture globale sans vérifier les lanceurs effectifs. |

## Règles des lots suivants

- Utiliser des sélecteurs limités aux racines des configurateurs adoptés. Pas de modification du thème général de Studio.
- Garder les contrôles métier, prix, références, compatibilités, galeries et transformations de photos hors des commits purement visuels.
- Rendre les menus, boutons et sélections lisibles sans changer leur ordre ni leurs fonctions.
- Porter le « ← Retour » seulement si un écran précédent existe, en conservant les choix encore compatibles. Séparer cette interaction des changements de style.
- Vérifier les points d’entrée de chaque sous-parcours à 390 et 1200 px, avec une sélection complète et retour, puis contrôler la navigation clavier et le focus. Tester tarifs, prix rendu, dessin et montage séparément lorsqu’un composant métier est modifié.

## Extension 1 : vérification minimale

Ouverture Chromium par les fonctions réelles du catalogue pour les huit entrées listées ci-dessus, sous 390 et 1200 px (16/16). La feuille est injectée après chargement ; les contrôles (ordre, libellé, état), les éléments et adresses d’images, ainsi que l’ajustement des visuels présents sont comparés avant/après. Le format testé, l’ouverture et le fond harmonisé sont vérifiés. Les sources de catalogue publiques utilisées en test sont des fixtures locales, les images écran ne sont pas un contrôle de disponibilité fournisseur. Pas de modification d’un parcours en production ni validation globale de tous ses cas.
 
## Note de repérage

Nicolazzi ne dispose pas du lanceur ManufacturerGuide dans la base V182 : vérifier le parcours de sélection propre à la fiche et ses finitions/poignées avant de choisir un sélecteur. Resigres a des parcours intégrés à app.js (receveurs, vasques et meubles), à inventorier et tester séparément.

Extension 2 : cinq entrées ouvertes en Chromium (390 et 1200 px, 10/10) à partir des fonctions réelles du catalogue avec données publiques locales et lignes d’essai. Ordre, textes et états des contrôles et les médias déjà affichés comparés avant/après. Aucun changement de logique. Photos fournisseurs non chargées depuis le réseau pendant ces tests.

Extension 3 : quatre entrées ouvertes en Chromium (390 et 1200 px, 8/8) avec la géométrie des dialogues dans le viewport. Les contrôles et les images/recadrages observés sont identiques avant/après, dont les dix pictogrammes d’implantation Vismaravetro (position et image de fond). Aucun changement métier ni écrasement des réglages de galerie.

Extension 4 : cinq entrées ouvertes en Chromium (390 et 1200 px, 10/10) à partir des fonctions réelles, avec données publiques locales. Comparaison avant/après de la liste des contrôles, de leur état, et des médias observés. Pas de modification ou validation exhaustive de Bette/Hidrobox ni des règles Sbordoni.

## Recontrôle avec toutes les couches chargées

Chromium a vérifié 24 points d’entrée à 390 et 1200 px, soit 48 ouvertures (dont les parcours Cielo/IRSAP du pilote). Le test contrôle, selon le parcours, le repère Retour, le focus, les états actifs, l’ordre des contrôles et les médias/pictogrammes observés. Il ne valide pas tous les écrans de toutes les marques : la matrice Hidrobox est distincte de son configurateur autonome, et les branches secondaires ne sont pas déclarées migrées. Aucun remplacement de photo ni de tarif.

Nicolazzi suit la sélection partagée du catalogue et non un configurateur de marque dédié dans la base inventoriée. Une retouche du catalogue générique doit faire l’objet d’un lot distinct avec test du parcours réel ; ce lot ne promet pas ce changement.

Extension spécialistes (base V188) : 5 entrées × 2 largeurs en Chromium avec sources de catalogues locales. Sur Sira, la sélection d’un autre pigment et son aperçu de simulation restent visibles ; sur Amphora, comparer la finition choisie avant et après le chargement de la feuille. Les requêtes d’images fabricant ne sont pas validées par la recette locale. Pas de navigation ajoutée et aucun faux bouton Retour pour les parcours en un écran. Les sous-parcours authentifiés et l’ajout au devis ne sont pas rejoués dans cette recette visuelle.

Extension robinetterie : séance Chromium à 390 et 1200 px sur les deux véritables modules, avec fixtures de catalogue et médias simulés. Comparer sélection et prix, ordre/frappe des champs, statut des boutons, corps/options déjà présents et attributs des images observées. Aucun bouton Retour artificiel ni appel de production.

## Recontrôle des parcours restants après la V200

Inventaire des racines et styles chargés dans `public/index.html`, confronté aux lanceurs réels et aux modules à la base `6eae70126b6e29645fbba2bd65ef851d6b6ebd43`. Une racine incluse dans l’habillage ne vaut pas validation de chacun de ses sous-parcours.

| Parcours restant | Entrée réelle / point à valider | Traitement |
|---|---|---|
| Hidrobox autonome | `HydroHidroboxConfigurator.open(p,targetRoomId)` → `#hidroboxGuided`. Distinct de la matrice `#brandConfigurator`. Retour déjà prévu dans le module entre familles, collections et fiches. | Habillage isolé : cartes, boutons réellement actifs, focus et Retour natif ; aucun changement des prises de commandes ou des visuels. |
| Resigres | Configurateurs et sélection gérés dans `app.js` ; plusieurs rendus sous `#resigresConfigurator` (receveurs, vasques, meubles). | Lot distinct ; vérifier encore le lanceur effectif pour chacun des trois types, le retour choisi et le maintien des contrôles dépendants. |
| Nicolazzi | Sélecteur catalogue partagé, sans configurateur de marque dédié identifié. | Ne pas retoucher l’ensemble du catalogue pour une marque ; d’abord recetter fiche → finition/poignée → ajout. |
| Zucchetti | Sélecteur générique `#manufacturerGuidedSelector` ; ne pas assimiler aux spécialistes déjà habillés. | Recetter le choix collection/produit, le retour et la logique de la gamme KOS avant toute modification partagée. |
| Lefroy Brooks, IRSAP, Cielo | Lots distincts déjà en cours. | Exclus de cette extension. |
| Sous-parcours secondaires | Hotbath/Alpi/Sanycces et moteur matriciel multi-marques : racines habillées, mais variantes de secours et états optionnels non exhaustivement contrôlés. | Tester chaque variante avant de déclarer la couverture complète ; garder les dialogues fournisseur et documents séparés. |

Recette autonome Hidrobox : `node tests/hidrobox-visual-browser.cjs` (390 et 1440 px, vrai module et ligne de dispatch, aucun accès production). Vérifie le panneau, le retour fiche → collections → familles sans fermeture, le maintien de la source photo et l’absence d’ajout pour une ligne non tarifée. Les prix et visuels distants ne sont pas validés par cette recette.
