# Passation Hydropolis Studio — état au 9 décembre 2026

## État courant — lenteur des photos initiales Dornbracht

- Production vérifiée sur https://hydropolis-studio-v3.onrender.com/ : **V11.64.110**, commit main `a27590870b8470d11f1374df327683897de7fa9f`, déploiement Render `dep-dccgu6jtqb8s73b681d0` en état live. PR #168 est déjà fusionnée.
- Branche de travail : `fix/dornbracht-first-screen-photos-2026-12-09`, créée depuis main après PR #168.
- Retour de Julien : le changement de finition est rapide ; l'attente restante concerne l'affichage des photos Chrome au début du parcours.
- Relevé de départ dans Chrome réel, session déjà chaude : clic Catalogue 324 ms, filtre/référence VAIA 20705809 311 ms, ouverture du configurateur 296 ms, sélection de collection VAIA 298 ms, réouvertures chaudes VAIA 290 et 285 ms. Ces mesures décrivent le retour du clic, pas la fin de téléchargement/décodage des photos. **Le froid n'a pas été isolé**.
- Sur la grille VAIA, 16 images ont fini par charger dans cette session : 8 URLs servies depuis `/dornbracht-verified/` et 8 depuis le CDN fabricant ; toutes étaient en `loading="lazy"`, y compris la vignette du modèle sélectionné. Toutes étaient complètes au moment du relevé. Ces constats confirment un problème de priorité/démarrage des vignettes ; ils ne prouvent pas à eux seuls que le CDN est l'unique cause.
- Cause code confirmée : `renderModels()` différait toutes les vignettes alors que seule la grande photo active avait une priorité haute.
- Correctif proposé V11.64.111 : chargement eager des images du premier écran (6 mobile, 10 tablette, 16 bureau), priorité haute pour le modèle actif et les premières vignettes, priorité auto pour le reste du premier écran ; le reste demeure lazy. Aucun URL ni association modèle/finition modifié.
- Fichiers modifiés : `public/dornbracht-configurator.js`, `tests/dornbracht-navigation-browser.js`, `package.json`, `package-lock.json`, `docs/reprise-dornbracht.md`.
- Garde-fous conservés : photo toujours liée à sa référence exacte ; prix et choix de finitions inchangés ; vérification des accessoires avant ajout non supprimée ; aucun changement aux dessins, fiches, exports ou projets.
- Tests passés au commit de code a45708675dc4a4c1e64e45adff6153ee87d4c5ca : Dornbracht navigation #8 / https://github.com/julien84000/hydropolis-studio-v3/actions/runs/48262910547 et Release validation #1104 / https://github.com/julien84000/hydropolis-studio-v3/actions/runs/48262910570 ; Chromium dédié, npm test, build et suite navigateur générale réussis. Fixture Chromium : clic finition 38 ms sur le nouveau module contre 51 ms sur l'ancien ; c'est un temps de clic, pas une mesure d'arrivée photo. L'assertion de test vérifie la source exacte de la photo Chrome. Aucune mesure avant/après de l'affichage photo après ce changement en production : la branche n'est ni fusionnée ni déployée.
- Aucun projet client modifié, aucun test de charge, aucune modification du forfait Render.

**PR ouverte :** https://github.com/julien84000/hydropolis-studio-v3/pull/169. Commit de code et mesures : 568faf197efb75ec5df0e5e62a35313893cf42cd. Workflow Chromium et validations PR : en attente au moment de cette mise à jour.\n\n**Prochaine action exacte :** conserver la PR ouverte et demander le feu vert de Julien avant toute fusion ou publication. Après feu vert seulement, reprendre dans Chrome le même parcours froid puis chaud : Dornbracht VAIA 20705809-46, modèle non préchargé MEM 20713782-46, puis Coalbrook DO1003CP ; mesurer interface, première vignette, photo exacte et contrôle avant ajout. Ne toucher à aucun projet.

## Historique et mesures originales


Dernière mise à jour : 2026-12-08 (correctif 11.64.110 poussé; validation CI à lancer)

## État de départ

- Dépôt : `julien84000/hydropolis-studio-v3`
- Base : `main` à `b35e01dcd5be6381c38d984de4a0815d62ba332f`
- Version source : V11.64.109 (PR #167, fusionnée dans main).
- Version en ligne vérifiée dans l’en-tête du site Render : V11.64.109.
- Branche : `fix/dornbracht-performance-bottleneck-2026-12-08`
- Code applicatif modifié sur la branche : `public/app.js` (V11.64.110), avec couverture dans `tests/dornbracht-finish-browser.js`.
- Cause confirmée : le catalogue lançait des recherches fabricant Dornbracht en arrière-plan; leur corrélation exacte avec les 13,8 s reste à confirmer par un retest après déploiement autorisé.

## Protocole et résultats avant correction

Navigateur : Chrome réel connecté. URL : `https://hydropolis-studio-v3.onrender.com/`. Aucun article ajouté et aucun bouton « Enregistrer » utilisé. L’application restaure automatiquement un projet en ouvrant le catalogue; aucune donnée de projet n’est incluse ici.

| Étape | Dornbracht | Coalbrook | Résultat |
| --- | ---: | ---: | --- |
| Accueil → Catalogue / filtre fabricant | 286 ms / 270 ms | 287 ms | Durée de retour des clics; pas la fin complète du rendu. |
| Ouverture du configurateur visuel | 424 ms | 281 ms | La grille/modale devient accessible rapidement dans cette session. |
| Sélection de VAIA / MEM | VAIA 269 ms; MEM 696 ms | modèle DO1003 280 ms | Réponse du clic; modèle et options deviennent accessibles. |
| Première vignette visible (passe chaude, Chrome connecté) | VAIA : 421 ms du clic collection à la première vignette locale de 500 px; grille de 20 modèles | — | Mesure distincte du délai de réponse du clic. Un état déjà utilisé dans cette session ne donne pas une mesure froide. |
| Changement de finition et photo exacte | VAIA 20705809-00 → 20705809-46 : photo correcte absente après 10 s; elle était chargée à l’observation suivante, 13,8 s après le clic (intervalle de transition non capturé plus finement). | DO1003BB → DO1003CP : photo Chrome exacte, largeur native 450 px, en 47 ms lors de la répétition chaude. | Écart manifeste sur la mise à jour de la photo après sélection. |
| Modèle d’une autre collection Dornbracht | MEM 20713782-46 : après 10 s, l’image principale montrait toujours l’ancien fichier VAIA `20705809-00.webp`; aucune image exacte MEM observée dans cette fenêtre. | — | Défaut confirmé : la photo précédente reste visible pour une autre référence/finition. |
| « Vérifier avant ajout » | MEM 20713782-46 : 4 659 ms jusqu’à l’état prêt à ajouter. Aucun ajout effectué. | Pas de contrôle distinct équivalent; bouton « Ajouter au projet » laissé intact. | Contrôle d’accessoires indépendant du chargement photo. |

Détails reproductibles : dans le catalogue, filtre Dornbracht, recherche `20705809`, « Configurer Dornbracht », collection VAIA, modèle `20705809`, puis finition `20705809-46`. Pour le modèle non préparé : collection MEM, modèle `20713782`, finition `20713782-46`. Coalbrook : filtre Coalbrook, ouvrir son configurateur, modèle Domo DO1003, changer `DO1003BB` en `DO1003CP`.

Les deux parcours donnaient les références et prix dans l’interface avant la fin de l’attente photo. La grille Dornbracht affichait 20 modèles VAIA et 10 finitions pour `20705809`; MEM affichait 23 modèles dans la famille choisie. Coalbrook affichait six cartes de modèles dans la grille observée.

Le catalogue annonce 113 282 références, dont 8 996 Dornbracht et 1 513 Coalbrook. Cette différence de volume seule ne prouve pas une cause : les clics d’ouverture/grille sont rapides dans la session mesurée.

## Froid / chaud et limites de mesure

- Les onglets Hydropolis existaient déjà dans le Chrome connecté; le démarrage à froid Render et un cache navigateur réellement vide ne sont donc pas établis. La première vignette locale VAIA est mesurée à 421 ms en passe chaude; une session neuve sans authentification atteint seulement l’écran de connexion, donc le configurateur n’y est pas mesurable. La répétition chaude Coalbrook est mesurée à 47 ms.
- Une nouvelle session Chrome isolée atteint la page de connexion. Sans authentification, le parcours configurateur ne peut pas être répété à froid dans cette session. L’en-tête confirme néanmoins V11.64.109.
- Le navigateur en lecture seule n’expose pas `performance.getEntriesByType`; aucun relevé réseau par ressource n’a été obtenu. La séparation entre appel Dornbracht, file d’images, cache HTTP et démarrage Render doit venir de l’inspection du code et de tests instrumentés hors production.
- Un premier sélecteur d’attente ne correspondait pas au DOM; son timeout n’est pas utilisé comme mesure.

## Causes et hypothèses

- Confirmé : le changement de finition Dornbracht peut laisser afficher une image d’une autre référence plus de 10 s dans le navigateur en ligne.
- Confirmé : VAIA 20705809-46 finit par charger la photo exacte, observée à 13,8 s après le clic; la frontière de chargement n’a pas été mesurée au milliseconde près.
- Confirmé dans le code : la voie prévue pour cette référence est une image locale exacte dans `public/dornbracht-verified/20705809-46.webp`, via l’index photo chargé par `public/dornbracht-prepared-photos.js`. Le test de navigateur existant vérifie ce chemin avec les routes fabricant bloquées.
- Confirmé dans le code : le rendu principal ne devrait afficher qu’une photo de la référence sélectionnée; sans photo exacte il doit montrer un placeholder. L’ancien fichier observé sur MEM ne s’explique pas encore par les garde-fous du code lu et devra être couvert par un test de changement de modèle dans la même fenêtre.
- Confirmé dans le code : chaque rendu de résultats du catalogue appelle `setupAutomaticCatalogImages`. Dornbracht est éligible; la première page lance jusqu’à 12 recherches en arrière-plan, avec 4 simultanées. Chacune appelle `POST /api/manufacturer-image`; même en mode `imageOnly`, le chemin générique scrape une page Dornbracht officielle avec un timeout de 18 s. Les erreurs visibles dans la console du navigateur (« auto manufacturer image » / source officielle indisponible) confirment que ces requêtes se produisaient pendant le parcours.
- Cause la plus probable du ralentissement global : ces recherches d’images automatiques inutiles pour le configurateur Dornbracht concurrencent les requêtes de navigation/photo et sollicitent inutilement le site fabricant. La concomitance est confirmée, mais la part exacte de ces appels dans les 13,8 s n’est pas encore mesurée directement.
- L’image exacte VAIA est préparée localement; sa latence devrait être très faible. Le temps observé et la photo obsolète peuvent aussi révéler un ancien état de l’interface ou une ressource cliente servie/cachée différemment. Pas de preuve qu’un cache périmé ou un démarrage à froid de Render soit la cause.
- Le contrôle des accessoires est une voie indépendante : `fetchMedia` n’est appelé qu’au clic « Vérifier avant ajout »; la miniature photo ne lance pas cette vérification. Mesure : 4 659 ms jusqu’à l’état prêt à ajouter sur MEM.
- L’ouverture, les changements de filtre, l’ouverture du configurateur et la sélection du modèle sont revenus en 270–696 ms dans la session mesurée. Le chargement du catalogue ou le rendu de la grille n’est donc pas le goulot visible dans cette passe.
- Hypothèse écartée pour l’instant : la file `MAX_PHOTO_REQUESTS=1` est réservée aux miniatures de cartes. La photo de la sélection passe par une requête prioritaire séparée; elle n’attend pas cette file selon le code.
- Le service Render est configuré sur `main`, déploiement automatique par commit; les PR previews sont désactivés. Le déploiement en ligne observé est `dep-dcc1nbhksfps73cq7b0g`, SHA `b35e01dcd5be6381c38d984de4a0815d62ba332f`. Aucun déploiement ni changement de forfait n’a été demandé ou déclenché.

## Règles de préservation

Ne pas modifier de projet client, ne pas lancer de test de charge en production et ne pas changer le forfait Render. Ne jamais substituer une photo de finition. Le contrôle des accessoires, la navigation, les prix, les finitions, dessins, fiches et exports doivent rester disponibles si Dornbracht ne répond pas.

## Fichiers, tests et prochaine action

- Branche de travail : `fix/dornbracht-performance-bottleneck-2026-12-08`.
- PR ouverte vers `main` : [#168](https://github.com/julien84000/hydropolis-studio-v3/pull/168); 6 fichiers touchés; aucun merge ou déploiement.
- Version candidate : V11.64.110 (mise à jour de `package.json` et du verrou `package-lock.json` pour invalider les URL d’actifs versionnées lors d’un futur déploiement).
- Fichiers modifiés/poussés : `public/app.js`, `tests/dornbracht-finish-browser.js`, `tests/v11.58-dornbracht.test.js`, `package.json`, `package-lock.json`, `docs/reprise-dornbracht.md`.
- Correctif : Dornbracht sort de la file générique d’images automatiques du catalogue. Les références préparées gardent leur visuel exact depuis `HydroDornbrachtPreparedPhotos`; aucune requête fabricant générique n’est lancée en défilant les cartes. Une référence absente garde le bouton de recherche manuelle et le configurateur continue à demander la photo exacte du SKU sélectionné.
- Contrôles préservés dans le code : la photo exacte et la validation des accessoires restent des voies distinctes; l’ajout ne contourne pas « Vérifier avant ajout ». Navigation, prix et finitions restent accessibles si le fournisseur échoue; dessins, fiches, données tarifaires et exports n’ont pas été modifiés.
- Test ajouté au script `npm run test:browser` : filtrer les appels génériques Dornbracht, parcourir VAIA → MEM dans une même fenêtre avec les API fabricant simulées à 503, vérifier l’absence de photo VAIA sur MEM, les prix/finitions/navigation, le bouton de vérification et le blocage de l’ajout après échec fabricant. Le test écrit aussi dans le journal CI les délais locaux (interface, première vignette, source exacte, image décodée, placeholder hors ligne et état d’échec de vérification); ces temps de fixture ne sont pas des mesures Render.
- Vérification pré-PR : parse Node de `public/app.js` et `tests/dornbracht-finish-browser.js` (OK); scripts/package parsés avec version 11.64.110 et nouveau test browser inclus. La première validation GitHub Actions (Release validation #1086) a exécuté 172 tests : 171 réussis, un échec ancien testant encore que Dornbracht soit éligible au scrape automatique. Échec précis : assertion obsolète dans `tests/v11.58-dornbracht.test.js`, sans échec fonctionnel du nouveau parcours.
- Correction poussée dans `tests/v11.58-dornbracht.test.js` : l’ancien test vérifie désormais que Dornbracht est exclu de `automaticImageEligible`, en cohérence avec la correction. Les workflows relancés sur le SHA `76f96d85592dbabe0ba7c70c77b06fb353933b18` : Release validation #1087 (run `48100558306`) et stockage articles/photos #22 (run `48100558248`), tous deux en cours au moment de la passation. Les chemins de dessin, fiches et exports ne sont pas modifiés.
- Après-correction, mesure locale simulée : en attente de CI. Mesure réelle de production impossible sans déploiement; aucune publication, fusion, modification Render, test de charge en production ni changement de forfait n’a été effectué.
- Temps avant correction en production : VAIA exacte 13,8 s observés; MEM 20713782-46 toujours sur l’ancien fichier après 10 s; première vignette VAIA 421 ms en passe chaude; « Vérifier avant ajout » 4,659 s; Coalbrook DO1003 Chrome exact 47 ms, passe chaude.
- Prochaine action exacte : lire les résultats Actions de la PR #168, corriger toute régression et compléter cette passation avec les temps du journal CI. Ne pas fusionner ni déployer avant accord.



## Mise à jour — validation CI

- La PR est ouverte, non fusionnée et non déployée. Dernier commit de code avant mise à jour documentaire : `159dcbba1df05450f9212aad10b028da4d2543a8`.
- Le test d’intégration de navigateur ajouté est exécuté par `npm run test:browser` dans le workflow Release validation. Il journalise les délais de fixture locale pour l’interface, la première vignette, la photo exacte, l’image décodée, le mode hors ligne et l’échec du contrôle accessoires. Ces durées ne représentent pas l’application Render.
- À la dernière vérification, les Actions #1087 (Release validation) et #22 (Free article and photo storage regression) étaient en cours sur le head actuel. Lire leurs résultats avant de conclure, puis reporter les mesures locales du navigateur et toute limite CI dans la PR.
- Aucun re-test post-correction sur Render n’est possible sans déployer; l’URL publique reste V11.64.109. Aucun merge, déploiement, test de charge en production ni changement de forfait Render n’a été effectué.
- Prochaine action exacte : récupérer la sortie complète des deux workflows sur ce SHA, confirmer le succès des contrôles et extraire les temps du parcours navigateur. Mettre ensuite à jour cette passation et la description de la PR avec ces résultats; ne pas fusionner ni déployer avant accord.

## Mise à jour — contrôle navigateur ciblé

- La suite métier `npm run check` et `npm test` réussit sur la branche; `npm run build` réussit également.
- Release validation #1088 s’arrête dans `tests/browser-consolidated.js:1006` avec l’assertion Bette « aucune classification fictive des variantes comme officielles ». Le workflow du commit de base `main` (SHA `b35e01dcd5be6381c38d984de4a0815d62ba332f`, run #1084) échoue avec la même assertion au même emplacement. C’est donc un échec préexistant, confirmé par comparaison à `main`, avant le test Dornbracht.
- Pour exécuter les deux parcours ciblés malgré cet arrêt plus tôt dans la chaîne, le commit `159dcbba1df05450f9212aad10b028da4d2543a8` met `dornbracht-finish-browser.js` et `coalbrook-2026-browser.js` en tête de `npm run test:browser`; chacun y figure une seule fois.
- Les workflows sur ce commit de code étaient en cours : Release validation #1089 (`48101655340`) et stockage articles/photos #24 (`48101655426`). La présente mise à jour de la passation est documentaire; récupérer l’exécution la plus récente après son commit.
- Le re-test est une fixture locale isolée avec APIs fabricant bloquées, pas un re-test post-correction sur Render. Le service reste V11.64.109; aucun déploiement/merge n’a eu lieu.
- Prochaine action exacte : lire le résultat des deux parcours ciblés et les délais de fixture, puis mettre la PR et cette passation à jour avec les mesures CI et le blocage Bette préexistant.

## État au dernier contrôle CI

- Head de code : `159dcbba1df05450f9212aad10b028da4d2543a8`; le head actuel inclut ensuite cette mise à jour documentaire.
- GitHub Actions sur la dernière tête documentaire : `npm run check`, `npm test` et `npm run build` sont verts; Free article and photo storage regression #25 est vert.
- Release validation #1090 (`48101769763`) est toujours en cours dans `npx playwright install --with-deps chromium`; `npm run test:browser` n’a pas encore commencé. Le job ne fournit pas encore de journal pour les deux parcours ciblés. Release validation #1089, sur le même code avant le dernier changement documentaire, attend aussi cette étape.
- Temps après correction : non mesurés tant que le test navigateur n’a pas démarré. Temps après correction sur Render : non mesurables sans déploiement; l’URL reste en V11.64.109. Aucun déploiement ni merge.
- Prochaine action exacte : récupérer la fin du run #1090. Si les tests Dornbracht/Coalbrook s’exécutent, consigner leur résultat et les durées fixture; s’ils sont bloqués ou échouent, consigner la cause et la limite dans la PR. Ne pas fusionner ni déployer avant accord.

## Complément — photo périmée pendant une requête lente

- Commit de code `668887c07cd494c557329ea95805f423708e9b8e` renforce `tests/dornbracht-finish-browser.js` : la route photo du SKU MEM `20713782-46` reste volontairement suspendue après le clic de finition. Le test exige que la photo VAIA et toute image soient retirées avant la réponse de l’API, puis libère la route avec 503 et vérifie que le panneau reste sans image étrangère.
- Le test inclut maintenant `memPlaceholderMs`, délai jusqu’au placeholder pendant la requête suspendue, et conserve le délai d’échec hors ligne séparé. Le fichier passe le parse JavaScript; le test navigateur n’est pas encore exécuté dans Actions.
- Le run #1091 sur le head précédent était encore à l’installation Playwright/Chromium lors de cette modification. Ce nouveau commit doit relancer la validation. Prochaine action exacte : vérifier le run du head actuel; si l’assertion immédiate échoue, corriger la logique de changement de référence dans `public/dornbracht-configurator.js`; sinon consigner le délai fixture et les résultats VAIA/Coalbrook dans la PR.

## Résultats navigateur — Release validation #1093

Code testé : commit `4073e788e53def7194cebdd092960a2a3148f808` (V11.64.110), à partir de `main` SHA `b35e01dcd5be6381c38d984de4a0815d62ba332f`.

- `npm run check`, `npm test` et `npm run build` : réussis. Régression stockage articles/photos #28 : réussie.
- Le navigateur Chromium a exécuté le test Dornbracht et le parcours Coalbrook. VAIA `20705809-46` Champagne brossé : source exacte affectée en 77 ms, image décodée en 87 ms; ouverture configurateur 36 ms et première vignette décodée 48 ms.
- MEM non préparé `20713782-46` : le test suspend sa requête photo. En 50 ms, le panneau passe au placeholder et aucune photo VAIA ne reste visible avant la réponse; après 503, le panneau conserve références, prix, finitions et navigation, et l’ajout reste bloqué si la vérification d’accessoires échoue. Échec hors ligne affiché en 89 ms; vérification en échec en 87 ms; zéro scrape Dornbracht générique lancé.
- Ces délais sont ceux d’une fixture locale (assets locaux, serveur isolé, API simulées), pas ceux de Render. Ils ne constituent pas une comparaison froide/chaude de production avec le délai live de 13,8 s.
- Le navigateur Coalbrook a terminé : `Coalbrook Chromium E2E OK` (modèle, finition, prix HT, corps associé, photo exacte, fiche officielle). Ce parcours n’a pas journalisé de durée après correction.
- Le workflow global Release validation #1093 termine en échec plus tard, sur `tests/browser-consolidated.js:1006` (assertion Bette). Le run de base `main` #1084 échoue à la même assertion au même emplacement; les deux parcours ciblés ont réussi avant cet échec préexistant.
- Fichiers code/test touchés pour ce travail : `public/app.js`, `tests/dornbracht-finish-browser.js`, `tests/v11.58-dornbracht.test.js`, `package.json`, `package-lock.json`. Les dessins, fiches, tarifs et exports ne sont pas modifiés.
- État : PR #168 ouverte, non fusionnée; Render toujours V11.64.109. Aucun déploiement, test de charge en production ni changement de forfait. Prochaine action exacte : faire relire la PR; si elle est ensuite approuvée pour déploiement, rejouer en navigateur connecté les mêmes parcours VAIA, MEM et Coalbrook en séparant démarrage froid, passe chaude, première vignette, photo exacte et contrôle avant ajout.

## Reprise : réécriture ciblée du configurateur

Lecture du module actuel : `changeFinish` appelle `renderModels` et reconstruit toutes les cartes; `drainPhotos` lance les requêtes de vignettes sans conserver leur AbortController. Elles ne sont donc pas annulées en quittant une collection ou en fermant la fenêtre. Ces comportements sont confirmés dans le code; leur contribution aux 13,8 s de production n'est pas isolée.

Travail en cours : conserver les cartes lors d'un changement de finition, mettre en cache la liste triée des modèles, suivre les requêtes de vignettes pour annuler celles devenues inutiles et ignorer leurs réponses tardives. Un scénario Chromium isolé est préparé pour comparer le code actuel au correctif, avec réponses photo suspendues. Le navigateur local est en cours d'installation; aucune nouvelle mesure navigateur n'est encore obtenue. Prochaine action : exécuter ce scénario avant/après, puis pousser le module, le test et les résultats ensemble. Aucun merge ni déploiement autorisé.


## Réécriture du module — candidate V11.64.110

`public/dornbracht-configurator.js` : grille conservée au changement de finition (seule l'image de la carte choisie est mise à jour); liste triée des modèles mémorisée par famille/recherche; contrôleurs des requêtes de vignettes suivis et annulés en quittant la collection/page ou à la fermeture. Une vignette déjà en cours pour le SKU choisi est promue sans dupliquer sa requête; les autres sont annulées quand une nouvelle photo sélectionnée doit être recherchée. Les réponses annulées ne remplissent plus le cache. Les contrôles accessoires restent inchangés.

Vérification locale : `node --check` du module et du nouveau test réussit. Chromium local est absent malgré le lanceur `/usr/bin/chromium`; son téléchargement a été refusé (HTTP403). Aucune nouvelle durée locale n'est revendiquée. Un workflow dédié `.github/workflows/dornbracht-navigation.yml` exécute le même scénario Chromium sur l'ancien module de main puis sur le module corrigé; il contrôle conservation des cartes, annulation d'une vignette périmée, réponse tardive ignorée et ajout bloqué après échec accessoires. Prix du scénario : valeurs synthétiques, aucune donnée client. Tous les appels externes du scénario sont interceptés.

Fichiers nouveaux : `tests/dornbracht-navigation-browser.js`, `.github/workflows/dornbracht-navigation.yml`. Le test dédié s'exécute indépendamment du contrôle Bette préexistant. Prochaine action exacte : lire ses deux sorties avant/après, corriger tout échec, compléter cette passation et la PR. Aucun merge ni déploiement.


## Résultat de la réécriture Dornbracht et correctif Bette demandé

Workflow dédié Dornbracht `48181801904`, job `147886429101` : les deux scénarios Chromium réussissent. Ancien module : grille remplacée (`gridPreserved:false`), requête de vignette conservée après changement de collection (`obsoleteThumbnailAborted:false`), clic finition 42 ms. Nouveau module : grille conservée, vignette annulée, clic 61 ms. Ce petit échantillon ne démontre PAS une baisse de latence; il démontre la suppression du travail DOM/réseau inutile. Réponse photo tardive ignorée et contrôle accessoires maintenu sur les deux versions. Aucune mesure de production supplémentaire.

À la demande explicite de Julien, correction de l'erreur Bette dans `tests/browser-consolidated.js` : deux assertions exigeaient des textes d'une ancienne navigation non vérifiée. Le module actuel `brand-configurators.js` utilise `bette-official-navigation.js`; les tests unitaires existants vérifient déjà les listes. Les assertions navigateur remplacées vérifient maintenant l'appartenance de chaque carte à la liste France, les huit modèles îlot et l'unique BetteLux Oval Couture non chiffrable (lien officiel, aucun bouton de configuration). Aucun tarif, accessoire ou classement Bette n'est changé pour satisfaire un ancien texte.

Parse JavaScript du test modifié : réussi. Prochaine action exacte : attendre la suite navigateur générale sur ce commit, confirmer le passage des nouvelles assertions Bette et traiter tout échec révélé. PR toujours ouverte; aucune fusion ni publication.


## 2026-12-09 — Couture confirmé dans le PDF fourni
Source relue : BETTE - Tarif 012027 PP HT bd.pdf, pages physiques 88–89 et 256–257 (imprimées 86–87 et 254–255). Le constat précédent « Couture non chiffrable » décrit un défaut des données intégrées, pas une absence du tarif. Julien avait raison.
- Baignoire 3466 TX, 1800 × 800 × 450 : blanc 2584 EUR HT, Key Colours 2780, Bespoke 2959. Habillage obligatoire B804-850/852/853 (Ivory/Elephant/Carbon) : 10376 EUR HT, commandé séparément. Vidages B642 479, B643 879, B601 chromé 235, B605 chromé 666.
- Vasque A220 TX et A220 HLW1,TX, 500 × 500 × 100 : blanc 861 EUR HT, Key Colours 989, Bespoke 1128. Habillage obligatoire B805-850/852/853 : 5404 EUR HT.
- Aucune donnée Couture modifiée à ce stade. Prochaine action exacte : décoder les groupes Bette existants, identifier les variantes TX éventuellement mal classées et relier les deux modèles aux bons groupes, en imposant l'habillage correspondant avant ajout ; remplacer les assertions qui figent Couture comme non chiffrable.
- CI de de95ead : Release validation #1097 / 48182187992, Free article/photo storage #32 / 48182187991 et Dornbracht navigation #2 / 48182188062 : toutes réussies.
- PR https://github.com/julien84000/hydropolis-studio-v3/pull/168 toujours ouverte, aucune fusion ni publication.


## 2026-12-09 — Correctif Couture implémenté
193 variantes ajoutées : baignoire 3466 TX (65), vasque A220 TX / HLW1,TX (128). Source : pages imprimées 87 et 255, aide de commande p.5 et nuancier de couverture. Blanc + 30 Key Colours + Natura (seul Bespoke autorisé pour îlot dans ce nuancier). AS blanc seulement, PLUS baignoire et PW vasque. Perçages spéciaux HLZ personnalisés non automatisés.
Deux groupes et cartes officielles reliés. Trois habillages obligatoires par groupe, B804 / B805 (850,852,853) ; blocage de l'ajout sans tissu, y compris si données accessoires indisponibles. Prix tissu ajouté au récapitulatif et enregistré séparément comme accessoire lié au produit ; référence produit TX conservée. Aucun rendu déclaré exact pour une combinaison de tissu non vérifiée.
Fichiers modifiés : trois chunks bette-config, chunk accessoires, brand-configurators.js, bette-official-navigation.js ; script reproductible scripts/import-bette-couture-2027.py ; tests tarif/navigation/compatibilité/navigateur et nouveau tests/bette-couture.test.js, branché à npm test.
Validation locale : 15 tests Node réussis (tarif, Couture, navigation, accessoires et compatibilité intégrale), parsing JS réussi. CI complète et parcours navigateur à lancer sur le nouveau commit.
Prochaine action exacte : vérifier Release validation de ce commit, en particulier le choix tissu et le bouton Ajouter dans browser-consolidated.js ; corriger tout échec, puis actualiser la PR. Aucun déploiement/fusion.


### Complément de validation Couture
Le premier CI Couture (48254828237) a signalé trois tests historiques comptant encore 93 groupes/62264 variantes. Compteurs actualisés à 95/62457, sans retirer leurs contrôles de contenu. Compteur tarif vérifié actualisé à 61743. URLs officielles des deux groupes renseignées.
Le test navigateur dédié Bette est désormais dans test:browser : création baignoire TX + B804 et vasque HLW1,TX + B805 dans un projet temporaire de test, vérification des prix distincts et lignes devis, réouverture et conservation du tissu. Le test ne touche aucun projet de production.
Prochaine action : attendre les tests du commit suivant et vérifier leurs logs ; les 15 tests ciblés locaux restent validés.


## 2026-12-09 — Fusion et mise en ligne terminées
- PR #168 fusionnée dans main à 08:19:36 UTC le 9 décembre 2026 ; commit de fusion squash `a27590870b8470d11f1374df327683897de7fa9f`.
- Render service `hydropolis-studio-v3`, branche suivie main, déploiement `dep-dccgu6jtqb8s73b681d0` terminé avec statut `live` à 08:20:46 UTC. Il sert le commit de fusion V11.64.110. URL : https://hydropolis-studio-v3.onrender.com/.
- Validation avant fusion : toutes les validations GitHub au head final réussies (Release validation #1101, Dornbracht navigation #6, Free article/photo storage #36). La suite navigateur générale inclut le test du parcours Couture.
- Aucun projet client utilisé/modifié. Le retest de vitesse Dornbracht à froid/à chaud dans Render demeure à faire en production avec le parcours VAIA 20705809-46, MEM 20713782-46 et Coalbrook DO1003CP, sans ajouter/enregistrer d’article.
- Étape suivante exacte : ouvrir le site en session utilisateur et reproduire les mesures de chargement en production pour confirmer si les 13,8 secondes d’attente photo ont diminué. Les tests de laboratoire prouvent la grille conservée, annulation des requêtes périmées, exactitude du visuel et blocage d’ajout sans accessoires; ils ne constituent pas une mesure de vitesse en production.
