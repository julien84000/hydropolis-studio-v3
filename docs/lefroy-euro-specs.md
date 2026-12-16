# Fiches techniques Europe Lefroy Brooks

Les PDF Euro remis par Hydropolis ne sont pas publiés dans le dépôt. Le nouveau parcours lit les associations exactes d'un inventaire privé authentifié, stocké avec les PDF originaux dans le PostgreSQL de Studio. Il ne modifie ni les prix, ni les associations de visuels, ni les projets sauvegardés. Les deux configurateurs proposent une fiche Europe pour chaque référence effectivement associée ; l'export du dossier technique reprend toutes les pages du PDF original, y compris pour un article déjà au projet. Les documents personnalisés sont conservés, ainsi que les dessins et les notices de pose indépendants. Le dossier de présentation n'est pas modifié.

## Inventaire privé

Le fichier JSON est à garder hors Git, à côté du dossier de PDF. Il contient deux objets :
- `references` : chaque clé est une référence exacte du catalogue Studio (majuscules A–Z et chiffres uniquement, espaces/tirets/points de présentation retirés), et chaque valeur est la liste des empreintes SHA-256 des PDF exacts qui s'appliquent.
- `files` : une clé par empreinte utilisée, et un chemin relatif dans le dossier d'import vers le PDF original.

Ne pas générer une référence en ajoutant/supprimant la lettre E par règle générale. Un rapprochement EU/UK, ou modèle/variantes de finition, doit être justifié et audité en amont. L'interface et l'export ne font aucune déduction de suffixe.

## Activation

1. Déployer la version du code dans Studio et confirmer sa disponibilité.
2. Utiliser de préférence la console Studio ci-dessous ; en secours uniquement, sur un poste autorisé, lancer `node scripts/import-lefroy-euro-specs.cjs https://hydropolis-studio-v3.onrender.com <inventaire privé.json>` avec une session administrateur Studio actuelle fournie en variable d'environnement `HYDROPOLIS_ADMIN_SESSION`. Ne pas placer le jeton dans un fichier, dans la ligne de commande ou dans la conversation.
3. Vérifier le nombre de PDF et de références activés, puis ouvrir une référence de contrôle dans le configurateur et exporter son dossier technique.

L'importeur valide d'abord tous les fichiers. Le serveur range les originaux par empreinte puis active l'inventaire d'un seul coup, après vérification des références aux fichiers. Un import incomplet, une modification concurrente ou un redémarrage avant l'activation n'altère pas l'index précédemment actif. Le téléchargement est réservé à une session Studio authentifiée et à un fichier de l'inventaire actif.

## Références de commande Europe

`orderReferences` est un objet facultatif de référence catalogue exacte vers référence Europe vérifiée pour la même finition. Une fiche cotée prouvant seulement le modèle ne prouve pas une référence de commande complète. Sur les nouveaux ajouts, la référence Europe vérifiée s'affiche au devis et dans l'Excel ; la référence catalogue d'origine reste la clé interne des tarifs. Les prix et projets déjà enregistrés ne sont pas migrés. Le CSV « Exporter la commande Lefroy Brooks » résout à l’export les références vérifiées, y compris pour un ancien projet sans le modifier, et place les cas non vérifiés en lignes à confirmer, laisse la référence Europe vide dans ces cas et ne contient pas de prix ni de coordonnées client.

## Console d’administration Studio

Dans le menu de session d’un administrateur, « Importer les fiches Europe Lefroy » réutilise l’authentification Studio existante. N’envoyez jamais un jeton ni un mot de passe. Choisir le dossier privé décompressé contenant un seul JSON d’inventaire à la racine, et exclusivement les PDF listés aux chemins relatifs prévus. Les fichiers originaux et le JSON préparé restent hors Git.

1. « Vérifier le dossier » vérifie hors ligne format, taille, chemins et SHA-256 des PDF, puis compare les références avec l’inventaire actif. Afficher les listes et les ajouts, remplacements et retraits. Aucun fichier n’est envoyé lors de cette étape.
2. « Transférer sans activer » transmet les originaux uniquement à l’API authentifiée de Studio après nouveau contrôle de la révision. Les fichiers transférés restent indisponibles tant que l’inventaire actif ne les référence pas.
3. « Activer les fiches » est une action séparée; le serveur vérifie la révision attendue et la présence de tous les fichiers dans une transaction. Contrôler les compteurs, puis rouvrir le configurateur et vérifier un dossier technique et le CSV de commande.
4. « Rétablir l’inventaire précédent » restaure d’un seul coup le précédent inventaire, éventuellement vide après le premier import, et vérifie aussi la révision active. L’écran et l’API de restauration sont réservés aux administrateurs. Ce rétablissement ne supprime pas les PDF privés transférés et ne modifie pas les projets enregistrés.

Une session admin ne peut activer que ses propres fichiers transférés dans les deux dernières heures. Elle ne peut pas rétablir une activation déclenchée par une autre session. Chaque bascule met à jour la révision, même si l’inventaire redevient vide.
