# Audit de recherche Hydropolis Studio — 17 décembre 2026

Branche astra/audit-recherche-213 issue de main aaeb111734c970d42bae4940fbba048bf2f2edb6 (11.64.213). #305 ouverte et non fusionnée au départ, fusionnée pendant la mission dans f3a122d12eabe572f82b1d61876dc1319d9dd378 (11.64.214). Aucun changement de base. Le navigateur Render indiquait encore 11.64.213 après actualisation. Le SHA du serveur n’est pas affiché. Les SHA ci-dessus identifient les sources examinées.

## 1. Faux résultats

Deux défauts reproduits sur lignes **synthétiques** dans public/catalog-guided-bath.js. Leur fréquence dans les données réelles est inconnue.

| Requête exacte | Observé | Attendu | Cause probable |
|---|---|---|---|
| vasque bleue | AUD-B, finition Blanc et variante Bleu, acceptée | Exclure ce conflit en attendant confirmation de la variante | Filtre couleur qui concatène les champs et retient un seul indice positif |
| meuble lavabo en noyer | AUD-N, seule finition « effet noyer », acceptée comme matière | Isoler les imitations. AUD-P indique explicitement placage noyer et passe | Filtre matière qui recherche le mot noyer dans la finition sans qualifier le matériau |

Sur ordinateur, lecture textuelle des deux pages de vasques. Les 96 cartes portaient une mention de bleu ou Oltremare, sans occurrence détectée de robinet, mitigeur, mixer, siphon, blanc, white ou bianco dans le texte contrôlé avant disponibilité. Exemples TILA OL et SHCOLAR60 OL. Ce contrôle lexical ne certifie pas chaque variante. Aucune couleur déduite des photos. Les témoins AUD-S et AUD-R sont bien refusés.

## 2. Références manquantes et phrases refusées

| Requête exacte | Observé sur les deux largeurs | Attendu et preuves | Cause probable |
|---|---|---|---|
| carrelage marbre bleu 120 cm | Recherche à préciser, aucune carte, Florim reste sélectionné | Effacer Florim, inclure notamment Marazzi M9M8, MEN3, MAH4 selon les tests de #305. Un côté de 120, même non carré, bleu et marbre obligatoires | Interprétation invalide reproduite en .213, remise à zéro non effectuée dans ce parcours |
| baignoire îlot blanche | Recherche à préciser | Baignoire blanche en pose libre, sinon zéro correspondance confirmée | Interprétation locale non prise en charge |
| bidet suspendu blanc | Recherche à préciser | Bidet blanc suspendu uniquement, sinon zéro | Interprétation invalide, usage Bidet insuffisant |
| sèche-serviettes noir mat | Recherche à préciser | Sèche-serviettes, noir et mat sur la même variante, sinon zéro | Couleur et aspect reconnus sans famille valide |

Pour les trois dernières lignes, aucune référence positive vérifiée. Le refus de la phrase est établi, le nombre de produits manqués reste inconnu. Sur .214 le parseur seul renvoie bien tileSide 120 cm, tileTone Bleu et tileEffect marbre, sans tileFormat. Rejouer l’interface avant de conclure à la résolution.

## 3. Classement et présentation

- « robinetterie industrielle » donne 223 articles. BA1005BB, BA1005BN, BA1005CP en tête. Les cinq pages ordinateur contiennent respectivement 0, 0, 0, 0 et 12 Lefroy Brooks, tous Ten Ten, dont TH1044AG et TH1044CP. Famille bien filtrée. Pour rendre Ten Ten visible dès la première page, diversifier les collections avant d’aligner les finitions. Cause probable liée au classement. Aucun seuil de rang imposé dans les tests.
- « meuble lavabo en noyer » donne 140 articles. Sur trois pages, aucun libellé de carte contrôlé avant disponibilité ne mentionne noyer, walnut ou nogal. Exemples Naxani Aalto 504000 et Gentle 505304, sans 505373. Aucun signal lexical de vasque seule, robinet ou mitigeur dans ce contrôle. Afficher la matière justifiée et distinguer décor, placage et massif. Présentation ou donnée manquante à départager sur les fiches.
- « marbre vert 120 × 120 R10 » affiche une seule carte Florim 793695, GLAM FOREST GREEN MAT 120X120. La collection Glam Luxe a pour seul effet marbre dans public/florim-collections.json et Florim|793695 vaut R10 dans public/florim-slip-grades.json. Critères concordants au niveau du catalogue. Le message général de vérification visuelle de teinte ne constitue pas une preuve.

## Mesures et limites

Chrome en recherche locale, aide IA décochée, 1440 × 950 puis 390 × 844 (largeur mobile émulée, pas de téléphone physique). Les douze compteurs concordent. Les pages au-delà de la première ont été examinées sur ordinateur pour les trois recherches détaillées ci-dessus. Un premier passage interrompu par un délai de saisie a été repris. Les contrôles restants donnent les mêmes valeurs sur les deux écrans.

| Requête exacte | Résultat et repère |
|---|---|
| WC blanc mat | 36, dont Clou CL/04.01070.20. Contrôle complet de finition à faire |
| receveur blanc mat | 58, dont Coalbrook BY1080MW Blanc mat |
| carrelage marbre bleu 119,97 × 119,97 cm R10 | 0, format volontairement atypique, aucun élargissement |
| marbre vert Marazzi 120 × 120 R10 | 0, cohérent avec tests/catalog-guided-tiles.test.cjs. Florim 793695 doit rester exclu |

Groq simulé hors réseau, validation du schéma et des témoins industriels réussie. Interception HTTP simulée prévue dans le test Chromium, non exécutée. **Groq réel non testé**. Aucun envoi de prix d’achat, de clé ni de donnée client à Groq. Ne pas activer de clé pour reproduire ces tests.

## Journal et reprise Gilbert

1. a9bd185 — 12 contrôles locaux réussis sur 18, six écarts décrits aux sections 1 et 2. Rejouer avec `node --test tests/astra-search.cjs`.
2. bf0ca45 — syntaxe du parcours vérifiée, lancement Node/Chromium restant. Commande `node tests/astra-search-ui.cjs`. Serveur temporaire sur port libre 10311, données isolées, appels navigateur hors origine bloqués. Les contrôles lexicaux signalent des candidats à examiner, y compris les synonymes non reconnus. Le test réutilise le moteur pour la teinte et l’effet des carreaux, conserver le contrôle indépendant des catalogues.
3. 992b737 — simulation réussie. Rejouer avec `node --test tests/astra-groq.cjs`.
4. Rapport — les modules et assertions ont été exécutés sous V8 avec adaptateur minimal, sans Node natif car l’environnement n’a pas démarré. Les essais Chrome ci-dessus ont été effectués séparément. Poursuivre depuis cette branche dans un environnement Node avec dépendances du dépôt et Playwright Chromium disponibles (PLAYWRIGHT_MODULE et CHROMIUM_PATH facultatifs).

```sh
git fetch origin
git switch astra/audit-recherche-213
node --test tests/astra-search.cjs tests/astra-groq.cjs
# Continuer malgré les échecs de diagnostic attendus
node tests/astra-search-ui.cjs
```

Pour isoler #305 sans fusion, depuis la racine de la branche avec les dépendances installées, utiliser un répertoire frère neuf et Playwright disponible par NODE_PATH ou PLAYWRIGHT_MODULE.

```sh
git worktree add --detach ../hydro-audit-214 f3a122d12eabe572f82b1d61876dc1319d9dd378
cp tests/astra-*.cjs ../hydro-audit-214/tests/
export NODE_PATH="$PWD/node_modules"
cd ../hydro-audit-214
node tests/astra-search-ui.cjs
```
