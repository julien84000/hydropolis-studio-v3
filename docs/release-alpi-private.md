# Alpi : catalogue public, conditions d’achat séparées

Le prix de vente HT Alpi actualisé apparaît dans Studio dès le déploiement, sans aucun fichier à importer. Le paquet catalogue public ne contient ni prix d’achat, ni remise fournisseur, ni règle de port. 3 095 références, avec signalement des anciennes lignes non confirmées. Les devis enregistrés conservent leurs prix.

## Conditions d’achat, en option
Le bouton d’import de la barre latérale a été retiré sur demande. Le stockage privé réservé aux administrateurs conserve les conditions déjà enregistrées. Le fichier privé ne contient pas le tarif public. Le port fournisseur est calculé une fois sur la commande, après remise. Sans configuration ou en cas d’erreur, les prix clients sont inchangés.

Le stockage dans un schéma privé PostgreSQL avec RLS exige une session active en lecture et un administrateur en écriture. Les réponses ne sont pas mises en cache. Ne jamais déposer le fichier d’achat dans Git ou sous public/.

Les plans officiels Alpi ont un aperçu local et un lien fabricant ; ils restent décochés par défaut. Voir les tests du catalogue et de l’API dans npm run build.

## V11.64.118 : photos
Pour une finition Alpi sans photo exacte, Studio reprend la photo vérifiée du même modèle avec mention « finition illustrative », aussi sur les articles déjà enregistrés. La simulation est volontaire, réversible et indiquée comme non contractuelle dans le dossier. Elle n’altère ni la référence, ni la finition tarifaire, ni la photo d’origine. Un visuel de façade n’est pas repris pour un ensemble complet ; un dessin coté n’est jamais utilisé comme photo.
