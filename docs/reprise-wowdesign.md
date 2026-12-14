# WOW Design — reprise du configurateur

- Base : `main` V11.64.149 (`eb87084`). Aucun déploiement.
- Chemin : Catalogue → fabricant WOW Design → collections illustrées → décors et références → quantité → devis. Profil du configurateur Florim réutilisé sans imposer l’entrée « Effet ». Filtres format, finition, épaisseur et antidérapance sur la même référence.
- Source tarifaire : le tableur `WOW TARIF 06.2026.xls`, feuilles « WOW PRICE LIST 2026 » et « WOW PRICE CODES 2026 ». 1 212 codes uniques dans 58 groupes : 947 au m², 265 à la pièce. Le PDF fourni « WOW TARIF 2026.pdf » est une grille par groupe, pas la source des références. Certains conditionnements de la grille contredisent la ligne SKU. Exemple : Nouvelle Vague 139391, 63 pièces, 0,302 m²/boîte au XLS (contre 0,460 au PDF). Le prix public conseillé et le conditionnement au code du XLS priment, sans déduire remises/conditions du prix picking ou palette.
- Prix au m² : boîtes entières, calcul à précision 0,0001 m², marge +10 % optionnelle avant arrondi. Le devis indique nombre de boîtes et m² réellement commandés. Les pièces ne sont pas facturées au m² ni arrondies à une boîte sans minimum confirmé. Port en sus à confirmer, aucun forfait Sassuolo ni franco déduit. Coûts d’achat et marges WOW laissés indéterminés.
- Seul prix chargé : colonne « Suggested Retail Price ». Arrondi en centimes. Aucun tarif picking/palette, condition d’achat, mot de passe, EAN ou HS dans l’export public/commit. Aucun prix même public dans les assets statiques. Le configurateur appelle `GET /api/catalogue-prices/wowdesign`, authentifié sans cache. La table complète (1212 clés) doit être configurée côté serveur avec `WOWDESIGN_PUBLIC_2026_06_GZ_B64`; sans variable le parcours reste consultable mais aucun ajout au devis. Ne pas coller le payload dans le dépôt. Génération :

    ```sh
    python scripts/import-wowdesign.py '[chemin]/WOW TARIF 06.2026.xls' \
        --sources '[dossier des extraits de pages officielles]' \
        --prices '[chemin hors dépôt]/wow-public-price.b64'
    ```

- Fabricant : [index des collections](https://www.wowdesigneu.com/collections/), [Nouvelle](https://www.wowdesigneu.com/collection/nouvelle/). Les visuels exacts ne sont pris que dans la carte du SKU avec le code exact dans le chemin de l’image ou un média unique à cette carte et sans code contradictoire ; quand le fabricant répète une photo d’une autre couleur, elle n’est pas assimilée au SKU. Les couvertures de collection ne sont jamais présentées comme photos exactes. Les brochures et fiches de conditionnement de collection ne sont pas appelées « fiche technique de la référence ».
- Ne pas inférer R10/R11 ou une épaisseur d’après une photo, une taille nominale, une finition mate ou une autre déclinaison. Les contrôles affichent uniquement les données vérifiées. Les produits officiels sans tarif exact restent consultables sans ajout au devis. Les références manquantes de média ou de fiche restent à compléter.
- Vérification à relancer : `node --test tests/wowdesign-configurateur.test.cjs tests/florim-configurator.test.cjs tests/marazzi-configurator.test.cjs tests/tile-quantity.test.cjs`. Exemple 139379 : 27 m² demandés, 59 × 0,461 = 27,199 m² ; marge 10 % : 65 × 0,461 = 29,965 m².

## Couverture contrôlée au 14/12

- 1 241 articles visibles : 1 212 au tarif de juin et 29 références du site sans tarif communiqué (Nagare / Pure). 60 collections ou groupes tarifaires, 56 avec couverture officielle. Quatre anciennes pages, Boho, Hammer, Spike Bars et WOW Collection, renvoient à l’accueil ; leurs articles restent au configurateur, sans réemploi d’une photo d’un autre groupe.
- 835 articles illustrés à la référence (806 tarifés, 29 sans prix), 406 sans média exact. 56 groupes disposent d’au moins un document fabricant de collection. Aucun PDF de fiche au SKU et aucune épaisseur n’ont pu être vérifiés au SKU dans les pages publiques consultées ; ne pas assimiler les PDF d’emballage/ambiance à une fiche produit. 65 références R11 ; pas de R10 confirmé.
- Contrôler auprès du fabricant les écarts entre codes tarifaires : Nouvelle Vague Old White `139389` W26 (tableur transmis) vs W30 (site) ; Reef `136497` WS4.2 vs W4.2, `136498` WS4.1 vs W4.1. Le site ne remplace jamais le prix et l’unité du tarif communiqué.
- Smoke navigateur isolé : `CHROMIUM_EXECUTABLE=/chemin/chromium node tests/wowdesign-browser.js`, prix synthétiques, accès protégé. Les images externes sont neutralisées dans ce test ; pas de certification de disponibilité HTTP de chaque média à partir du conteneur.

## Pages fabricant vérifiées par modèle, 14 décembre 2026

- 100 carreaux : 23 Nouvelle (8,5 et 10,5 mm), 36 Bits (8,5 mm), 18 Rebels (8,5 mm), 16 Trencadis (10 mm) et 7 Sukabumi (8,5 mm). Les accessoires restent séparés. Les liens au modèle sont distincts des fiches de référence individuelles.
- 33 R10 ajoutés : 18 Bits/Bits Square mats, 9 Rebels 5×15 mats et 6 Trencadis Artic/Basalt/Chalk Gaudi ou Guell. Deux R11 Trencadis Rila ajoutés. Pas de propagation à un autre format, brillant ou profil.
- Dix collections ont des liens aux pages techniques. Le visuel 139389 est identifié dans l’archive fabricant : lien uniquement, pas de réhébergement. Ne pas utiliser une photo d’une autre finition.
- Aucun changement des valeurs du tarif, du port fournisseur ou de la surface au SKU. Nouvelle Vague demeure à 0,302 m²/boîte, cohérent avec le document fabricant arrondi à 0,30.
