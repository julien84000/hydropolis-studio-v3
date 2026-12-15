# Robinetterie : recherche guidée (pilote)
- Base : main, V11.64.149. Changements isolés ; aucune mise en production.
- Catalogue → « Trouver une robinetterie » : saisir une demande ou modifier les critères détectés. On revient au parcours habituel par le rail des marques ou la recherche classique.
- Le texte est interprété localement par des règles : moteur d’IA distant non connecté. Pas de transmission de données, de prix ou de projets à un prestataire.
- Les teintes et aspects sont cherchés sur la même référence tarifaire. La finition fabricant reste le libellé de la carte. Les styles sont des tags éditoriaux par collection, pas des données fabricant, et couvrent une sélection initiale seulement.
- Dimensions, géométrie, nombre de sorties et de trous restent au configurateur. Ne pas assouplir automatiquement les autres critères.
- Prochaine étape : élargir les collections classées puis brancher, si souhaité, un interpréteur IA qui ne produit que des filtres structurés et réutilise le même contrôle catalogue.
- Tests ciblés : `node --test tests/catalog-guided.test.cjs`. Test navigateur : `CHROMIUM_PATH=/usr/bin/chromium node tests/catalog-guided-browser.cjs`.

## Pilote Groq, branche feat/catalogue-guide-groq
- Option volontaire « Aide IA (Groq) » : seul le texte tapé est envoyé. Les critères reconnus localement sont conservés. Le catalogue reste seul responsable des résultats et des prix.
- Activer exclusivement sur une instance isolée et protégée : `HYDRO_CATALOG_GROQ=1` et `GROQ_API_KEY` dans les variables du service. Pas de base, de jeton ou de données de production. Ne pas réutiliser l’aperçu V12 ni publier ce pilote sur main.
- Service authentifié, 220 caractères max, modèle GPT-OSS 20B, sortie structurée vérifiée, limite par utilisateur et par instance, attente courte, retour au moteur local en cas de problème. Ne pas saisir de données client.
- `node --test tests/catalog-guided.test.cjs tests/catalog-interpret.test.cjs` vérifie le contrat et les erreurs avec fournisseur simulé. Le premier appel réel est à confirmer sur le service de test avec la clé, jamais consignée ici.
