# Recette catalogue avant activation Groq — 16 décembre 2026

Analyse et exécution des fonctions de recherche de l'aperçu `bf69d3c` sur ses données versionnées. Tests directs du moteur, sans modifier l'aperçu, main ou Render ; ni test navigateur authentifié ni nouvel appel au fournisseur.

## Priorité 1 : Lefroy Brooks Ten Ten
Les quatre références réelles TH1044AG/CP/NK/PB sortent pour « robinet bain douche industriel Lefroy Brooks », mais pas pour « mélangeur bain douche industriel Lefroy Brooks ». L'exception de style Industriel existe ; le type Mélangeur manque car le libellé est anglais (bath shower mixer with handwheels on standpipes). Ne pas assimiler en bloc « mixer » à « mélangeur » ou « mitigeur ». Le libellé « Lefroy Brooks Ten Ten industriel » est refusé pour vocabulaire hors schéma ; accepter des collections nommées via un filtre local canonique, sans élargir les données envoyées à Groq.
Source : https://uk.lefroybrooks.com/ten-ten-bath-shower-mixers/th-1044

Contre-épreuve locale, association type Mélangeur uniquement sur ces quatre références (simulation sans écriture catalogue) : 4 résultats attendus, 1 avec chromé = TH1044CP, 0 avec « mitigeur », 0 avec « 3 trous » non attestés. Ne pas étendre le rattachement à tout Ten Ten sans preuve par modèle.

## Autres cas bloquants / périmètre
- Dornbracht TARA 20713892-28 : « avec vidage » n'est pas pris en charge. Mapper l'exigence avec une preuve exacte par variante et ne pas la supprimer pour faire ressortir un résultat.
- Alpi London LO E892 CR : chaîne avec « corps compatible » refusée ; la même recherche sans accessoire est comprise, sans preuve ici de correspondance produit. INC1 892 reste le seul corps attesté pour ce cas.
- BetteLux Oval Silhouette : recherche baignoire en îlot non couverte par le pilote. Prévoir famille distincte et exclure Oval I, murale.
- Carrelage : le cas Bits est interprété localement en Mat + 3,7 × 11,6 + R10. Le marbre vert très veiné est compris en 120 × 120 + R10 + effet Marbre, le vert et le veinage restent des préférences. Ce passage n'a pas recompté les références carrelage en ligne.

## Feu vert
La branche aperçu a 9 commits propres et n'intègre pas le commit Cielo de main. Partir de main, porter uniquement la recherche et les associations sourcées, puis vérifier sur un environnement de test : Ten Ten positif et négatifs, carrelage exact, Cielo cuvette + abattant, et recherche locale de secours. La démo actuelle reste utilisable avec la formulation « robinet bain douche industriel Lefroy Brooks » dans le moteur versionné ; cela ne vaut pas validation de la recherche sur tout le catalogue ni validation en production.
