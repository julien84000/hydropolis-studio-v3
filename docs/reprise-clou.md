# Reprise Clou

Branche dédiée depuis main (V11.64.149). Non déployée. Le catalogue est construit sur le fichier **CLOU-Price-list-01-01-2027.xlsx**, en-tête tarif au 01/01/2027, mise à jour 09/12/2026, malgré le libellé ancien de l'onglet. Les [CGV publiques Clou](https://clou.nl/wp-content/uploads/2025/03/CLOU-Price-list-2025-low-res.pdf#page=341), art. 5.1, précisent prix hors TVA et hors port. Aucun prix hors source ou sans référence certaine n'est créé.

- 1 116 lignes numériques ; 1 105 articles importés après huit doublons de même prix et trois lignes à deux codes (1253 à 1255). Trois codes marqués retirés ou sans prix non ajoutés. Les deux doublons de compatibilité différente portent un avertissement.
- Grille du [site fabricant](https://clou.nl/fr/), puis famille, série, matière/finition mentionnée, recherche, référence et prix. Le filtre Nouveaux produits reprend la légende de surbrillance verte de l'Excel. Visuels de la grille uniquement illustratifs ; ceux d'un article ne sont affichés que s’ils sont rattachés à la référence.
- 63 pages d’archives publiques et 115 pages produit rapprochées. Les 1 105 articles ont 832 pages officielles liées, 773 visuels et 106 dessins vérifiés ; les médias non vérifiés sont laissés vides. Le bouton « Vérifier sur Clou » tente une résolution à la demande : une seule page par référence, domaine imposé, pas de redirection ni recherche de masse au chargement. Les dessins ou notices anciens ne valent pas une attestation de cotes de pose actuelles. Notamment Hammock CL/05.60020 : cotes de réservation divergentes suivant les éditions, à confirmer.
- Le serveur utilise **HYDRO_CLOU_PURCHASE_POLICY** et ne renvoie que le résultat calculé sur les références/quantités canoniques aux administrateurs. Clés : discountStandard, discountExposition, franco, portStandard, portBaignoireSimple, portBaignoireDouble, portClever, francoCuvettes. Renseigner les valeurs uniquement dans les variables privées au moment d’une activation autorisée ; aucune condition commerciale réelle dans ce dépôt. Valeurs nettes non persistées. Mode exposition explicite, estimation interne distincte des totaux publics. Commandes mixtes, cuvettes à tarif incertain et baignoires non qualifiées restent à confirmer.
- Exécuter `node --test tests/clou-configurator.test.js`, puis test navigateur sur une instance isolée et valider l'ajout d’une référence, le dossier technique et le rôle administrateur. Le relevé des médias restants est disponible dans `clou-medias-a-completer.tsv` ; un export incomplet ne doit pas être annoncé comme exhaustif.

## Couverture par famille

| Famille | Articles | Pages officielles | Visuels | Dessins |
|---|---:|---:|---:|---:|
| Lavabos | 71 | 71 | 71 | 13 |
| Lave-mains | 232 | 207 | 207 | 13 |
| Toilettes et bidets | 54 | 47 | 47 | 12 |
| Baignoires | 24 | 19 | 18 | 7 |
| Robinets, bondes et siphons | 146 | 141 | 116 | 14 |
| Meubles | 85 | 79 | 79 | 11 |
| Miroirs | 27 | 25 | 20 | 13 |
| Accessoires | 239 | 233 | 205 | 14 |
| Pièces détachées | 227 | 10 | 10 | 9 |

Le [catalogue Clou 2027](https://clou.nl/wp-content/uploads/2026/11/CLOU-Price-list-2027-5-low-res.pdf) documente 360 pages et indique une hausse de 5 % sur les prix imprimés 2025. Elle est déjà appliquée dans les prix Excel 2027. Le PDF dépasse 43 Mo ; les vues archivées ne sont pas un contrôle exhaustif des variantes du PDF.
