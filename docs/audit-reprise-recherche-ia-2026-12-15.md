# Recherche IA — audit de reprise, 15 décembre 2026

Périmètre : toutes familles, pas seulement la robinetterie. Production observée : V11.64.172. Aucun changement de production. Le registre historique (29 marques, 142 245 lignes, 70 776 avec au moins une association indexée) n’inclut pas les nouveaux lots ci-dessous et ne constitue pas un contrôle exhaustif par référence.

## Blocage reproduit dans le moteur local du pilote

Exécution de `parse` et `matches` depuis `public/catalog-guided.js` au commit `9d911970ff894140b5be0664f07a79b8314078af`. Les témoins de `matches` sont des objets minimaux représentatifs, pas une mesure de la recherche réelle sur toutes les références.

| Témoin | Observé | Condition de validation |
|---|---|---|
| Robinetterie industrielle, Lefroy Brooks Ten Ten | Le critère est reconnu, mais Ten Ten n’a aucun tag dans le moteur | Ten Ten doit ressortir en style seul, conformément à [la présentation industrielle du fabricant](https://uk.lefroybrooks.com/news/ten-ten-our-new-industrial-1920-range). Ne pas assimiler toute la collection à une pose, à des croisillons ou à une finition. |
| Mitigeur mural trois trous, style industriel, laiton brossé | Les six critères sont reconnus | Garder le percement, la pose, le type et la finition sur la même référence ; ne pas forcer Ten Ten si aucun exact ne correspond. |
| Coalbrook Bank et Decca, industriel | Les deux sont retenus | Conserver [Bank](https://coalbrookuk.co.uk/range/bank) en industriel déclaré ; revoir [Decca](https://coalbrookuk.co.uk/range/decca), que le fabricant situe dans un registre contemporain urbain. Rainures seules ne font pas un style. |
| Carrelage marbre très veiné 120 × 120 cm R10 plutôt vert | Requête rejetée avant le catalogue | Garder format et R10 stricts sur la même référence, vert et veinage en préférences ; jamais de R9 ou de terrazzo en résultat exact. |
| Paroi de niche 100 cm, hauteur 200 cm, verre satiné | Requête rejetée | Recouper implantation, plage de pose, hauteur et verre du même modèle ; côté seulement s’il change la référence. |
| WC suspendu noir brillant | Requête rejetée | Ne retenir qu’un WC suspendu et la finition brillante réelle de sa référence. Témoin Cielo Itaca ITVSKN, 707 € HT Studio ; exclure les WC à poser, noirs mats, les bidets et les abattants. |
| Sèche-serviettes électrique 750 W | Requête rejetée | Contrôler famille, mode électrique et puissance de la même référence ; ne pas confondre watts électriques et puissance hydraulique à un ΔT donné. |

Le test Render est sain (`/api/health`) et le formulaire protégé s’affiche. Aucun nouvel appel Groq ni test de recherche authentifié pendant cette passe. La branche de l’aperçu est séparée et sa base accuse 49 commits de retard sur main : ne pas la fusionner telle quelle.

## Sanycces — sept collections, descriptions fabricant et style interprété

| Collection | Indices | Tags suggérés et garde-fou |
|---|---|---|
| [Duna](https://sanycces.es/coleccion/duna/) | Dunes ; bain japonais pour Ofuro | Organique (interprétation). Inspiration japonaise limitée à Ofuro. |
| [Oasis](https://sanycces.es/coleccion/oasis/) | Textures naturelles, chaleur | Contemporain doux, naturel (interprétation). Matière à confirmer par variante. |
| [Calma](https://sanycces.es/coleccion/calma/) | Recherche de simplicité | Minimaliste (interprétation). Socle bois, métal et RAL/NCS sont des options. |
| [Pool](https://sanycces.es/coleccion/pool/) | Brutalisme adouci par la géométrie arrondie | Brutaliste déclaré. Industriel uniquement comme rapprochement éditorial, pas comme synonyme. Inox 316L pour robinetterie et 304L pour accessoires : ne pas généraliser. |
| [Arc](https://sanycces.es/coleccion/arc/) | Lignes courbes, équilibre forme/usage | Contemporain aux lignes courbes (interprétation). Le matériau des baignoires ne s’étend pas aux WC. |
| [Dedal](https://sanycces.es/coleccion/dedal/) | Formes simples, hommage aux outils de couture | Contemporain et inspiration artisanale (interprétation). Une poignée texturée ne suffit pas pour l’industriel. |
| [Tempo](https://sanycces.es/coleccion/tempo/) | Formes douces, éléments textiles | Contemporain doux / organique (interprétation). Textile seulement sur les modèles documentés. |

[Index officiel des produits](https://sanycces.es/productos/). Loop : pas de page de collection exploitable dans ce relevé ; ne pas deviner le style. La présence d’un corps Sanybox dans le catalogue ne prouve pas sa compatibilité avec toutes les façades.

## IRSAP et Cielo — garde-fous supplémentaires

- IRSAP, trois gammes vérifiées : [Tesi](https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/radiateurs/radiateurs-eau-chaude) classique/intemporel d’après le fabricant ; [Piano](https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/gamme-produits/radiateurs-de-decoration) tubes plats et dessin linéaire, contemporain/minimaliste comme interprétation ; [Relax](https://www.irsap.com/fr/heat/radiateurs-et-chauffage-design/gamme-produits/radiateurs-relax) rigueur géométrique déclarée. Pour chaque famille, contrôler la puissance sur la déclinaison et les conditions du fabricant. Radiateur avec porte-serviette en option ≠ sèche-serviettes par défaut.
- Cielo : les pages [Le Giare](https://www.ceramicacielo.it/it/collezioni/legiare/), [Shui Comfort](https://www.ceramicacielo.it/en/collections/shui%2Bcomfort) et [Itaca](https://www.ceramicacielo.it/it/collezioni/itaca) renvoient le même descriptif général lors de ce relevé. Ne pas le transformer en trois styles spécifiques attestés. Partir de la [bibliothèque technique](https://www.ceramicacielo.it/en/download/download%2B2d%2B%7C%7C%2Bdata%2Bsheets/) et des pages produit. La finition et le tarif restent ceux de la variante exacte.

## Ordre de mise en œuvre

1. Repartir du code de production actuel sur une branche de test et indexer en lecture seule les variantes sourcées par famille.
2. Séparer filtres stricts et préférences visuelles ; conserver les critères du texte en cas d’erreur Groq. Distinguer « aucun résultat exact » et « critère non documenté ».
3. Rejouer ces témoins dans l’interface du pilote sur ordinateur et mobile, avec et sans Groq, sans données client, avant toute activation. Le pilote doit aussi échouer proprement quand un fournisseur ou un modèle n’est pas couvert.
