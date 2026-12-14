# Recherche guidée : résultats constatés, 14 décembre 2026

Le fichier public/catalog-guided.js a été exécuté tel quel sur le commit du pilote Render `3ddd026ec9a2b1ecd16592fe8540955fe4d222cb`. Exemples produits contrôlés avec des lignes de test, pas avec des sessions ni des dossiers clients. Les résultats ci-dessous ne certifient pas le parcours connecté dans le navigateur. Les deux appels serveur Groq consignés à 14:37 UTC sont distincts.

| Cas | Observation | Décision |
|---|---|---|
| « mitigeur mural 3 trous en laiton brossé » | Le parseur conserve mural, mitigeur, 3 trous et brossé. Il transforme laiton en teinte Doré. | Suffisant pour un filtre esthétique doré brossé ; pas pour garantir laiton ni matière. Créer un critère de finition explicite avant d'annoncer un résultat exact. |
| Hotbath Guy, BBP vs TB | Laiton brossé PVD est accepté et Tuscan Bronze rejeté. Une ligne Or brossé PVD est aussi acceptée. | Marquer Or brossé en alternative, pas en résultat strict laiton. Le correctif de libellé Hotbath en production est indépendant. |
| Lefroy Brooks Ten Ten TH 1044 | Exclu de la recherche industrielle : Ten Ten manque dans le tableau de styles. Rejet correct pour « mural 3 trous ». | Ajouter la preuve stylistique aux références corroborées ; distinguer colonnettes, mur, plage et trous. Ne pas convertir industriel en type ou pose. |
| Carrelage marbre vert très veiné 120×120 R10 | Non traité par ce pilote, y compris sans le mot carrelage ; la dimension est hors périmètre. | Ne pas annoncer une recherche carrelage active. Au développement, jointure R10 + format sur même référence et étiquette de préférence pour vert/veiné. |

Sources fabricant : [TH 1044 Ten Ten](https://uk.lefroybrooks.com/ten-ten-bath-shower-mixers/th-1044), [Hotbath Tuscan Bronze](https://hotbath.com/en-gb/news-blog/the-trend-colour-for-bathroom-taps-and-accessories/), [Florim CEDIT Policroma](https://www.florim.com/en/products/all-collections/policroma). [Critères et huit références témoins CEDIT](https://github.com/julien84000/hydropolis-studio-v3/blob/0aaf15d54bb8f39331c71ca2fcc04c20a373f39f/docs/audit/recette-recherche-groq.json).

Aucune production ni configuration Groq modifiée. Ne pas considérer les cas ci-dessus comme des références catalogue supplémentaires dans le total de 454.
