# Preuves complémentaires par référence — 14 décembre 2026

Contrôle des index structurés présents dans le dépôt Studio, snapshot V11.64.150. Aucun test de disponibilité, de prix ou d’URL de ces éléments. Jointure par code complet : casse et séparateurs ignorés, aucune suppression de code de finition ni rapprochement par nom. Les nombres décrivent le périmètre des marques concernées dans le manifeste, pas le total multi-sources de 142 245 lignes. Les mesures d’une même marque se chevauchent.

| Marque et registre | Résultat par référence Studio | Sens de la preuve |
| --- | ---: | --- |
| Alpi, `alpi_official_products.json` | 457 sur 4 646 lignes, 821 entrées de l’index | Code complet retrouvé dans le registre du fabricant. Les images du registre peuvent être génériques. Ce contrôle n’annule pas les correspondances établies à partir du tarif français ni ne prétend les revérifier. |
| Catalano, `catalano-drawings-index.json` | 500 sur 1 430 | Renvoi exact au plan et à la page du catalogue ; pas nécessairement une fiche individuelle. |
| Catalano, `catalano-sheets-index.json` | 348 références rattachées, dont seulement 82 avec le même code dans l’enregistrement source | Les 266 autres utilisent des alias ou des variantes partageant une fiche : présenter comme document du modèle tant que la variante n’est pas confirmée dans le PDF. |
| Coalbrook, `coalbrook-official-assets-2026.json` | 508 sur 1 513 pour l’image, 71 pour le document strictement au code, à partir de 206 entrées documentaires | Un code de modèle commun à plusieurs finitions ne prouve pas une fiche spécifique à la finition. |
| Lefroy Brooks, `lefroy-tap-official-index.json` | 2 472 références sur 3 397 jointes à une variante indexée ; 32 jointes par code du modèle sans suffixe | Couverture des correspondances article–finition ; ne pas la convertir en couverture des photos ou des fiches. |
| Florim/CEDIT, `florim-packaging-index.json` | 1 198 sur 5 889 (Florim) et 248 sur 521 (CEDIT) | Jointure marque et SKU : lignes avec rattachement conditionnement, pas preuve de R10/R11 ni de stock. |

Pour la recherche, utiliser chaque niveau de preuve uniquement pour le champ auquel il correspond. Le même identifiant de variante doit porter les filtres techniques simultanément. Pas de propagation d’un plan, d’un visuel ou d’un classement antidérapant à une autre variante sans preuve.

### Vérification des champs utiles à la recherche guidée

Rapprochement marque + référence complète des fichiers `*-slip-grades.json`, état V11.64.150. Une classe absente est « non vérifiée », jamais assimilée à R9 ; l’absence d’index dédié Fioranese ne prouve pas l’absence de documentation fabricant.

| Marque | Lignes | R9 | R10 | R11 | R12 | Sans classe dans l’index |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Florim | 5 889 | 526 | 1 212 | 503 | 5 | 3 643 |
| CEDIT | 521 | 95 | 59 | 6 | 0 | 361 |
| Marazzi | 6 159 | 870 | 692 | 567 | 23 | 4 007 |
| Fioranese | 1 156 | 0 | 0 | 0 | 0 | 1 156 |

- **Gessi** : registre Areas Pro Incastri et Origini, 1 167 associations exactes code article + code de finition présentes parmi 16 211 lignes Studio. Limite : deux collections et pas de vérification individuelle de la réponse du CDN.
- **Treemme** : 11 413 correspondances de visionneuse sur 14 306 lignes ; 1 034 lignes seulement correspondent à une photo exacte avec octets marqués vérifiés dans ce registre. Ne pas traiter une simulation/visionneuse comme une photo de finition.
- **Hotbath** : flux photographique additionnel de 52 références strictes (22 modèles), dont 36 jointures aux 2 554 lignes du tarif extrait. Ne mesure pas la couverture issue des galeries par collection ou des autres registres.
