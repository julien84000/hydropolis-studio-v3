# Passation Dornbracht — lenteur du configurateur

Dernière mise à jour : 2026-12-08 (investigation en cours)

## État de départ

- Dépôt : `julien84000/hydropolis-studio-v3`
- Base : `main` à `b35e01dcd5be6381c38d984de4a0815d62ba332f`
- Version source annoncée : V11.64.109 (PR #167, fusionnée dans main)
- Version réellement servie par Render : à relever avant toute modification.
- Branche : `fix/dornbracht-performance-bottleneck-2026-12-08`
- Cause du ralentissement : non mesurée à ce stade. Aucune hypothèse n’est confirmée.

## Protocole à exécuter avant modification

Dans un navigateur réel, sans ouvrir de projet ni ajouter d’article :

1. Dornbracht : ouvrir le configurateur, attendre l’affichage de la grille, choisir VAIA 20705809, sélectionner 20705809-46 Champagne brossé et relever la photo exacte. Cliquer sur « Vérifier avant ajout » sans aller jusqu’à l’ajout.
2. Répéter le même parcours avec un modèle d’une autre collection Dornbracht dont les photos ne sont pas préchargées.
3. Répéter exactement le parcours pour Coalbrook.
4. Faire une passe à froid (nouvelle session/cache vide) puis une passe à chaud (cache de la même session).
5. Relever séparément : réponse initiale de l’interface, grille utilisable, première vignette, photo exacte après changement de finition, vérification avant ajout. Noter les appels et leur durée pour distinguer catalogue, rendu, images, fabricant, cache et démarrage à froid Render.

## Journal

Aucun chrono utile n’a encore été relevé. La première mesure sera commitée et documentée avant toute modification de code.

## Règles de préservation

Ne pas modifier de projet client, ne pas tester la charge en production et ne pas changer le forfait Render. Ne jamais substituer une photo de finition. Le contrôle des accessoires, la navigation, les prix, les finitions, dessins, fiches et exports doivent rester disponibles si le fabricant ne répond pas.

## Fichiers et suites

- Fichiers modifiés : aucun.
- Tests lancés : aucun.
- À faire : mesurer le comportement en ligne avant correction; confirmer la version déployée; identifier le goulot; corriger puis retester les mêmes parcours; ouvrir une PR sans fusion ni déploiement.
- Prochaine action exacte : ouvrir le site en navigateur réel, relever la version et lancer la mesure froide Dornbracht/Coalbrook.
