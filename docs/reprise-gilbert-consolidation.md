# Reprise Gilbert · V11.64.169 — candidat de validation

- Base production observée : V11.64.168, lot Nicolazzi Listino 2024 p. 379 ([#239](https://github.com/julien84000/hydropolis-studio-v3/pull/239), `b77bef0fddd49cb432edcb6906fff4eb02b77243`).
- Précédent candidat V11.64.167 (`33ef212ff162088dadc5a89e95e7415ac549a85b`) : tests verts. Le nouveau candidat conserve le lot Nicolazzi complet (70 variantes, trois visuels/plans, index, tests de parcours et prix).
- Passations : [Listes IRSAP et Cielo](reprise-gilbert.md), [Tarifs Sanycces, Sira, Cielo et fixations Sbordoni](reprise-gilbert-tarifs.md).
- Les PR #236 et #237 restent isolées. Ne pas fusionner #235 séparément.
- Les deux lots ont réussi leurs tests CI sur leurs têtes exactes et ensemble sur la V11.64.167. La recette tarifaire #237 a confirmé les quatre parcours et le PDF sur Chromium bureau (1440) et mobile (390).
- Prochaine action : vérifier Release validation et les deux recettes Chromium sur le candidat actualisé, en plus de la régression stockage. Ne déployer ni fusionner dans main sans validation explicite.
- L’index privé de dimensions IRSAP ne doit jamais être commité : vérifier son provisionnement serveur avant toute exploitation en production. Laisser les valeurs inconnues non déduites. Les 17 modèles Sanycces et 86 groupes Sira non confirmés sont documentés dans [le reste à vérifier](tarifs-a-verifier.md).
