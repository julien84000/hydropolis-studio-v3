# Passation Dornbracht — lenteur du configurateur

Dernière mise à jour : 2026-12-08 (investigation en cours)

## État de départ

- Dépôt : `julien84000/hydropolis-studio-v3`
- Base : `main` à `b35e01dcd5be6381c38d984de4a0815d62ba332f`
- Version source : V11.64.109 (PR #167, fusionnée dans main).
- Version en ligne vérifiée dans l’en-tête du site Render : V11.64.109.
- Branche : `fix/dornbracht-performance-bottleneck-2026-12-08`
- Cause du ralentissement : non confirmée.
- Aucun code applicatif modifié à ce stade.

## Reproduction et mesures avant correction

Navigateur : Chrome réel connecté. URL : `https://hydropolis-studio-v3.onrender.com/`. Aucun article ajouté et aucun bouton Enregistrer utilisé. L’application restaure automatiquement un projet en ouvrant le catalogue; le contenu de projet n’est ni consulté ni inclus dans ce journal.

| Étape | Dornbracht | Coalbrook | Interprétation |
| --- | ---: | ---: | --- |
| Navigation Accueil → Catalogue | 286 ms | — | Durée de retour du clic, pas la fin complète du rendu. |
| Clic filtre fabricant Dornbracht | 270 ms | non mesuré | Durée de retour du clic, pas une mesure fiable de grille entièrement prête. |
| Recherche VAIA `20705809` | non mesuré | — | Un essai d’attente a expiré car le sélecteur ne correspondait pas; le relevé ne prouve pas une lenteur de 10 s. Le snapshot suivant montrait 10 résultats dont `20705809-46`. |
| Première vignette cible | non mesuré | non mesuré | À relever avec une attente sur une image chargée et sa référence exacte. |
| Photo exacte après finition `20705809-46` | non mesuré | — | À relever. |
| « Vérifier avant ajout » | non mesuré | non mesuré | À relever sans franchir l’étape d’ajout. |

Le catalogue annonce 113 282 références au total, 8 996 pour Dornbracht et 1 513 pour Coalbrook. La mention visible « Catalogue local + index serveur · cache actif » est un indice d’architecture, pas une preuve de l’état du cache ni de la cause.

La session Chrome avait déjà d’autres onglets Hydropolis ouverts. Cette première passe ne peut donc pas être qualifiée de froide côté cache navigateur ou Render. Les temps de retour de clics ne suffisent pas à isoler le goulot.

## Hypothèses et causes

- Confirmé : aucune cause applicative n’est encore confirmée.
- Piste à vérifier : traitement du catalogue Dornbracht plus volumineux que Coalbrook.
- Piste écartée pour l’instant comme preuve : l’échec du premier sélecteur Playwright ne mesure pas un délai de rendu.
- Non mesurés : coût du chargement catalogue, rendu de la grille, chargement des images exactes, appel fabricant et vérification accessoires, démarrage Render à froid.
- Le navigateur n’expose pas `performance.getEntriesByType` dans son contexte d’évaluation en lecture seule; les durées réseau devront être relevées autrement ou notées comme indisponibles.

## Protocole restant avant modification

1. Dans le configurateur Dornbracht, ouvrir la grille, sélectionner VAIA `20705809`, basculer vers `20705809-46` Champagne brossé et relever la vignette exacte.
2. Choisir un modèle d’une autre collection Dornbracht absent des photos préchargées et répéter.
3. Répéter le même parcours dans Coalbrook.
4. Relever séparément : réponse initiale, grille utilisable, première vignette, photo exacte après changement, « Vérifier avant ajout ».
5. Faire une passe froide et une passe chaude, sans test de charge; préciser si l’état froid de Render ou du cache navigateur n’a pas pu être établi.
6. Identifier le principal goulot, corriger, puis répéter les mêmes cas en local ou sur une prévisualisation explicitement non destinée à la production.

## Règles de préservation

Ne pas modifier de projet client, ne pas lancer de test de charge en production et ne pas changer le forfait Render. Ne jamais substituer une photo de finition. Le contrôle des accessoires, la navigation, les prix, les finitions, dessins, fiches et exports doivent rester disponibles si Dornbracht ne répond pas.

## Fichiers et suites

- Fichier modifié : `docs/reprise-dornbracht.md`.
- Tests automatisés : aucun lancé.
- Tests navigateur : version en ligne identifiée; retours de clics Accueil→Catalogue (286 ms) et filtre Dornbracht (270 ms); recherche VAIA non chronométrée; parcours exact et Coalbrook restant.
- Prochaine action exacte : reprendre la même page de catalogue, ouvrir le configurateur Dornbracht et mesurer grille / vignette / changement de finition / vérification sans ajouter au projet.
- À faire après diagnostic : correction ciblant le goulot confirmé, tests des mêmes parcours, mise à jour de ce journal, puis PR. Ne pas fusionner ni déployer avant accord.
