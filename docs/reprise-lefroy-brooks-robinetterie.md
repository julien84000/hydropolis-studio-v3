# Lefroy Brooks — catalogue officiel robinetterie UK & Europe

Passation Hydropolis Studio (11 décembre 2026). Base production inchangée : `8b3fb7c` / V11.64.137.

## Périmètre et comptage

- 715 URLs produit issues du [sitemap UK & Europe](https://uk.lefroybrooks.com/sitemap.xml), réparties sur 40 rubriques ; 679 pages produit ont effectivement pu être lues. L'association de plusieurs pages au même code ramène cet ensemble à 662 modèles. 36 pages produit restent à relire.
- 655 modèles avec visuel fabricant rattaché à leur code, 2522 associations modèle–finition et 591 fiches dont le code complet figure dans le nom du fichier lié sur la page du modèle ; 547 modèles avec au moins une notice de pose associée. Le contenu de chaque PDF et tous les téléchargements n'ont pas été vérifiés individuellement.
- Classic : 56 mélangeurs bain-douche (54 visuels ; 53 fiches exactes par nom de fichier), 24 colonnes de douche (24 visuels ; 16 fiches exactes par nom de fichier, les 8 autres ont au moins une notice) et kits via la liste commune de 67 produits (67 visuels, 65 fiches par nom).
- [Classic Taps](https://uk.lefroybrooks.com/all-classic-taps) : accès Lavabo / Bain / Bidet / Cuisine distincts. [Classic Showers](https://uk.lefroybrooks.com/all-classic-showers) : kits, mélangeurs bain-douche et colonnes distincts. Les mélangeurs bain-douche sont visibles depuis Bain et Douche, par montage. C'est un lien de navigation, pas une duplication sur un devis.
- XO5500 et XO5502, deux modèles distincts, fiches individuelles fabricant vérifiées sur les codes imprimés. WTE-BL1144 : la page officielle renvoie à la fiche **BL1144**, non intégrée comme fiche exacte du WTE-BL ; sa notice de colonne reste consultable.

## Garanties

Les 3 397 lignes du tarif EUR Hydropolis restent inchangées. Aucun prix GBP ou zéro du site britannique n'est utilisé. Un modèle présent sur le site mais absent du tarif exact peut être consulté mais jamais ajouté au devis. Les photos d'une autre finition sont signalées ; seules les photos de finition exacte sont enregistrées par ce parcours au projet. Les photos fabricant récentes sont chargées en taille adaptée à la galerie ; en l'absence de correspondance vérifiée, le configurateur n'utilise pas d'image d'une référence voisine.

## Reprise

```sh
python scripts/rebuild-lefroy-fittings.py . ../official-cache
node --test tests/lefroy-tap-official-index.test.cjs tests/lefroy-official-image-expansion.test.js tests/lefroy-guided-2026.test.js
CHROMIUM_BIN=/usr/bin/chromium node tests/lefroy-tap-official-browser.cjs
```

Le premier script réutilise un cache des pages détail et retente les pages manquantes. La navigation sanitaire guidée lavabos/WC/bidets n'est pas touchée. Ne pas oublier de changer la version de production et le cache du service worker lors du futur déploiement.
