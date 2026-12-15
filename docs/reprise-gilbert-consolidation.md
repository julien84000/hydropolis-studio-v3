# Reprise Gilbert · V11.64.167 — candidat de validation

- Base production observée : V11.64.166 (`31c6858202f4e6ee802f1bd595ee947eb5d8faba`).
- Deux lots consolidés, sans toucher à main, Render ni aux projets : PR #236 (`3d2b2e9d6273063634ad496023a87bcc8d98c56e`) et PR #237 (`76e9ba4a2447f90f2ccf6d98cee89f477b78d840`). Ne pas fusionner #235 séparément.
- Passations : [Listes IRSAP et Cielo](reprise-gilbert.md), [Tarifs Sanycces, Sira, Cielo et fixations Sbordoni](reprise-gilbert-tarifs.md).
- Les deux lots ont réussi leurs tests CI sur leurs têtes exactes. La recette tarifaire #237 a confirmé les quatre parcours et le PDF sur Chromium bureau (1440) et mobile (390).
- Prochaine action : vérifier Release validation et les deux recettes Chromium sur le candidat consolidé, en plus de la régression stockage. Ne déployer ni fusionner dans main sans validation explicite.
- L’index privé de dimensions IRSAP ne doit jamais être commité : vérifier son provisionnement serveur avant toute exploitation en production. Laisser les valeurs inconnues non déduites. Les 17 modèles Sanycces et 86 groupes Sira non confirmés sont documentés dans [le reste à vérifier](tarifs-a-verifier.md).
