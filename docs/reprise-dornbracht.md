# Passation Dornbracht — lenteur du configurateur

Dernière mise à jour : 2026-12-08 (mesures de référence terminées; diagnostic du code en cours)

## État de départ

- Dépôt : `julien84000/hydropolis-studio-v3`
- Base : `main` à `b35e01dcd5be6381c38d984de4a0815d62ba332f`
- Version source : V11.64.109 (PR #167, fusionnée dans main).
- Version en ligne vérifiée dans l’en-tête du site Render : V11.64.109.
- Branche : `fix/dornbracht-performance-bottleneck-2026-12-08`
- Code applicatif modifié : aucun.
- Aucune cause de code confirmée pour la latence globale; le délai photo et la photo obsolète sont confirmés.

## Protocole et résultats avant correction

Navigateur : Chrome réel connecté. URL : `https://hydropolis-studio-v3.onrender.com/`. Aucun article ajouté et aucun bouton « Enregistrer » utilisé. L’application restaure automatiquement un projet en ouvrant le catalogue; aucune donnée de projet n’est incluse ici.

| Étape | Dornbracht | Coalbrook | Résultat |
| --- | ---: | ---: | --- |
| Accueil → Catalogue / filtre fabricant | 286 ms / 270 ms | 287 ms | Durée de retour des clics; pas la fin complète du rendu. |
| Ouverture du configurateur visuel | 424 ms | 281 ms | La grille/modale devient accessible rapidement dans cette session. |
| Sélection de VAIA / MEM | VAIA 269 ms; MEM 696 ms | modèle DO1003 280 ms | Réponse du clic; modèle et options deviennent accessibles. |
| Changement de finition et photo exacte | VAIA 20705809-00 → 20705809-46 : photo correcte absente après 10 s; elle était chargée à l’observation suivante, 13,8 s après le clic (intervalle de transition non capturé plus finement). | DO1003BB → DO1003CP : photo Chrome exacte, largeur native 450 px, en 47 ms lors de la répétition chaude. | Écart manifeste sur la mise à jour de la photo après sélection. |
| Modèle d’une autre collection Dornbracht | MEM 20713782-46 : après 10 s, l’image principale montrait toujours l’ancien fichier VAIA `20705809-00.webp`; aucune image exacte MEM observée dans cette fenêtre. | — | Défaut confirmé : la photo précédente reste visible pour une autre référence/finition. |
| « Vérifier avant ajout » | MEM 20713782-46 : 4 659 ms jusqu’à l’état prêt à ajouter. Aucun ajout effectué. | Pas de contrôle distinct équivalent; bouton « Ajouter au projet » laissé intact. | Contrôle d’accessoires indépendant du chargement photo. |

Détails reproductibles : dans le catalogue, filtre Dornbracht, recherche `20705809`, « Configurer Dornbracht », collection VAIA, modèle `20705809`, puis finition `20705809-46`. Pour le modèle non préparé : collection MEM, modèle `20713782`, finition `20713782-46`. Coalbrook : filtre Coalbrook, ouvrir son configurateur, modèle Domo DO1003, changer `DO1003BB` en `DO1003CP`.

Les deux parcours donnaient les références et prix dans l’interface avant la fin de l’attente photo. La grille Dornbracht affichait 20 modèles VAIA et 10 finitions pour `20705809`; MEM affichait 23 modèles dans la famille choisie. Coalbrook affichait six cartes de modèles dans la grille observée.

Le catalogue annonce 113 282 références, dont 8 996 Dornbracht et 1 513 Coalbrook. Cette différence de volume seule ne prouve pas une cause : les clics d’ouverture/grille sont rapides dans la session mesurée.

## Froid / chaud et limites de mesure

- Les onglets Hydropolis existaient déjà dans le Chrome connecté; le démarrage à froid Render et un cache navigateur réellement vide ne sont donc pas établis. La répétition chaude Coalbrook est mesurée à 47 ms.
- Une nouvelle session Chrome isolée atteint la page de connexion. Sans authentification, le parcours configurateur ne peut pas être répété à froid dans cette session. L’en-tête confirme néanmoins V11.64.109.
- Le navigateur en lecture seule n’expose pas `performance.getEntriesByType`; aucun relevé réseau par ressource n’a été obtenu. La séparation entre appel Dornbracht, file d’images, cache HTTP et démarrage Render doit venir de l’inspection du code et de tests instrumentés hors production.
- Un premier sélecteur d’attente ne correspondait pas au DOM; son timeout n’est pas utilisé comme mesure.

## Causes et hypothèses

- Confirmé : le changement de finition Dornbracht peut laisser afficher une image d’une autre référence plus de 10 s.
- Confirmé : la photo de VAIA 20705809-46 finit par apparaître exacte, mais après plus de 10 s dans la passe observée.
- Confirmé : le contrôle des accessoires fonctionne et l’état « prêt à ajouter » apparaît après 4,659 s sur MEM; l’ajout n’a pas été déclenché.
- Piste prioritaire : appels d’enrichissement média / validation fabricant déclenchés par le changement de référence, ou état photo conservant une réponse ancienne pendant leur attente. L’inspection du code doit départager les deux.
- Le chargement initial du catalogue ou le rendu de la grille n’est pas le goulot principal observé, mais les durées de réseau et le vrai cold start ne sont pas mesurés.
- Aucune preuve ne permet d’attribuer la latence au démarrage Render.

## Règles de préservation

Ne pas modifier de projet client, ne pas lancer de test de charge en production et ne pas changer le forfait Render. Ne jamais substituer une photo de finition. Le contrôle des accessoires, la navigation, les prix, les finitions, dessins, fiches et exports doivent rester disponibles si Dornbracht ne répond pas.

## Fichiers, tests et prochaine action

- Fichier modifié/poussé : `docs/reprise-dornbracht.md`.
- Autres fichiers modifiés : aucun.
- Tests lancés : parcours navigateur en ligne décrit ci-dessus; aucun test automatisé lancé.
- Tests restant : construire des tests de régression pour changement de modèle/finition, photo exacte ou placeholder, vérification accessoires et données/prix sans réseau fournisseur.
- Prochaine action exacte : inspecter dans `dornbracht-configurator.js`, `dornbracht-product-media` et leurs tests le changement de référence et les appels photo/document/accessoires; isoler la requête qui retarde la photo et éviter l’affichage de l’ancienne image.
- Après correction : retester VAIA, MEM 20713782 et DO1003 sur la même branche/harness; mettre à jour ce journal avec les mesures avant/après; ouvrir une PR. Ne pas fusionner ni déployer avant accord.
