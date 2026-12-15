# Démo Groq isolée, préparation sur V11.64.173

Base de production d'origine : 4173e1547a2bfe8ebf100b84bbf4c78ee22dc4df. Branche de **test**, sans modification de main ni Render. Portage de la route et de l'interface utiles depuis le pilote 3ddd026, sans appliquer les anciennes versions de l'app. Le navigateur traite les critères produit et relit le catalogue chargé. Deux parcours : robinetterie avec aide Groq facultative, carrelage en local seulement. Pas d'enregistrement de requête ou de devis.

## Déploiement test, seulement après autorisation

- Dans Render, uniquement le service isolé `hydropolis-studio-groq-test`, conserver les secrets déjà saisis et l'activation du service de test. Utiliser la branche de test et la commande `node scripts/groq-preview.cjs`, jamais le service de production. Aucun accès à une base de production ; la commande de prévisualisation refuse DATABASE_URL et utilise un répertoire temporaire, protégée par le mot de passe déjà configuré.
- Au démarrage, vérifier /api/health (preview:true), la protection de la page, et les checks synthétiques Groq. Les logs ne contiennent que l'état Groq/local et les noms de critères. La route est désactivée hors du serveur de prévisualisation, même si les variables sont présentes.
- Modèle unique `openai/gpt-oss-20b`, sans bascule vers autre modèle ou fournisseur ; timeout 2200 ms, 6 requêtes/minute/utilisateur, 18/minute et 800/jour servis depuis le processus. En cas de quota, délai, réponse malformée ou filtrage privé, recherche locale. Ne pas considérer les plafonds applicatifs comme une garantie tarifaire du compte Groq.
- L'appel authentifié ne prend qu'un seul champ `query`, avec un vocabulaire produit vérifié côté client et serveur. Champs et mots non pris en charge (nom propre, coordonnées, instruction, caractéristiques inconnues) ne sont pas transmis. Aucun contexte projet/catalogue/achat n'est envoyé ; aucune suggestion de SKU générée par Groq. Les valeurs Groq sont vérifiées par rapport aux critères confirmés localement ; les critères explicites ne disparaissent pas.

## Recette reproductible

| Essai | Attendu |
|---|---|
| Robinetterie, « mitigeur mural 3 trous en laiton brossé » | Mural / mitigeur / 3 trous / brossé / mention réelle « laiton brossé » sur la variante. Pas de simple doré PVD, pas de 3 sorties assimilées à 3 trous. Aucun produit ajouté. |
| Robinetterie, « robinet lavabo avec le style des années 30 » | Filtres Lavabo et Rétro ; mention Groq si la requête atteint le fournisseur et reçoit des critères valides. |
| Recherche « marbre très veiné vert 120 × 120 cm R10 » | Format et classement R10 vérifiés sur la même référence ; aucun R9, format voisin ou terrazzo de substitution. Vert/veinage sont des préférences visuelles jamais prétendues vérifiées. |
| Cas positif « carrelage mat 3,7 × 11,6 cm R10 » | WOW Design Bits Celadon 133013 apparaît ; pas 133004 brillant, 133031 carré, 138134 bordure. |
| Quota simulé 429 et clé désactivée, demande robinet 3 trous | Retour local ; le percement et la finition restent actifs. |
| Texte synthétique avec un nom/adresse ou demande de mitigeur avec LED | Blocage ; aucune émission vers Groq ni résultat approximatif présenté. |
| Retour marque Coalbrook | Le catalogue standard et les configurateurs restent accessibles. |

Tests : `node --test tests/catalog-guided*.test.cjs tests/catalog-interpret.test.cjs tests/groq-preview.test.cjs`, navigateur Playwright sur un serveur local avec base temporaire et compte test (`tests/catalog-guided-browser.cjs`). Données carrelage : uniquement classes sourcées déjà importées dans les tables Florim/CEDIT, Marazzi, WOW et autres éventuelles ; une classe inconnue ne donne jamais de match R10. Filtres portés en catalogue local ; nouvelles marques non prises en charge ne sont pas annoncées comme vérifiées.

Le pilote Render historique 3ddd026 a exécuté deux requêtes Groq réelles le 15/12 à 14:36:58 UTC (type, style, teinte ; type, perçages, teinte, aspect, position). Cette preuve concerne le pilote existant, pas encore cette branche. Les tests navigateur sur le portage emploient des réponses Groq simulées et un serveur local ; tester réellement le fournisseur sur la nouvelle branche reste à faire après autorisation Render.
