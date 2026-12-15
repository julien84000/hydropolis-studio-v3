# Recette IA — trois familles, deuxième passe (15/12/2026)

Suite du [premier relevé](./audit-reprise-recherche-ia-2026-12-15.md). Contrôle des preuves techniques et des données catalogue lues sur [Studio V11.64.172](https://github.com/julien84000/hydropolis-studio-v3/tree/cde59c9e7c9c76f3b72af6cef6e79d1ccb271a6c), sans activation de la recherche ni modification de production.

## Carrelage : « marbre très veiné 120 × 120 cm R10 plutôt vert »

- **Marazzi Frammento MMZW Macro Verde et MN01 Micro Verde** : [page fabricant](https://www.marazzi.it/collezioni/frammento/), deux références vertes 120 × 120 cm R10, également R10 dans l’index Studio `public/marazzi-slip-grades.json`. Ce sont des effets graniglia/terrazzo : exclusion si l’effet marbre est demandé. Le mot « vert » et les critères techniques ne suffisent pas.
- **CEDIT Policroma Alpi Verde** : [fiche fabricant](https://www.florim.com/it/prodotti/tutte-le-collezioni/policroma/alpi-verde) ; candidat esthétique, mais ne pas hériter un R10 de collection ou de finition. La page affiche du mat R9 ; ne pas proposer cette finition en résultat exact.
- **Del Conca GRME03R Onice Verde** : témoin extérieur au catalogue Studio actif identifié. [Fiche teinte avec code 120 × 120](https://www.delconca.com/fr/collections/del-conca/marble-edition/onice-verde/) et [PDF tableau technique R10](https://www.delconca.com/file/Home/del-conca/download/cataloghi-prodotto/marble-edition/Marble_Edition.pdf#page=37). Effet onyx à bandes, à ne pas faire passer pour un marbre très veiné ni pour une offre chiffrable dans Studio. Le manifeste des catalogues actifs ne liste pas Del Conca.
- Verdict sur **ce lot de témoins** : aucun exact confirmé dans Studio ; ne pas en conclure que tout le catalogue est sans résultat.

## Parois : « niche, largeur finie 100 cm, hauteur 200 cm, verre satiné »

- **Vismaravetro Sk-in SK** : témoin positif au niveau modèle/configuration. [Fabricant](https://www.vismaravetro.it/en/model/fixed-shower-enclosure-sk-in-SK-recess) : vrai montage niche, hauteur standard 2000 mm, verre satiné code 08. En V172, index `niche:sk-in:SK` : 1000 mm appartient aux bandes [980,1000] et [980,1170]. Ce chevauchement n’autorise pas à attribuer un prix ou un code final sans choisir le profil, le côté SX/DX et la ligne de tarif exacte.
- **Smack MK** : [fabricant](https://www.vismaravetro.it/fr/modele/cabine-de-douche-paroi-fixe-Frame-MK-niche) confirme le modèle niche, la hauteur 200 et le verre 08 ; deux fourchettes agrégées 78–158/159 cm sont affichées. Dans l’index tarifaire Studio, les bandes encadrantes [980,995] et [1080,1095] n’incluent pas 1000 mm. Vérification exécutée : 990 mm oui, 1000 mm non. Ne pas arrondir au modèle voisin ni étiqueter « introuvable fabricant » ; indiquer que la cote ne trouve pas de ligne tarifaire.
- Lors d’une requête « verre satiné », utiliser le code **du verre**. Un profil satiné, un verre transparent, ou une photo qui paraît mate ne sont pas un match.

## Chauffage : « sèche-serviettes électrique 750 W »

- **IRSAP Jazz JL M 050V 01 A4 01 NNN** : exact sur [fiche officielle Jazz](https://www.irsap.com/resources/non_indicizzati/FABDIS_France/Jazz_radiateur-seche-serviettes-asymetrique-electrique_IRSAP.pdf#page=2), blanc, 1290 × 500 mm, électrique connecté, 750 W. Pas de confirmation de présence de ce SKU dans le tarif privé actif : aucune affirmation de prix ou commande. Dans ce même tableau, JL S = 500 W et JL G = 1000 W : deux contre-exemples utiles.
- **IRSAP Jazz_S Électrique** : [fiche France](https://www.irsap.com/fr/heat/radiateur/jazz-s-electrique) donne une configuration 1460 × 600 mm, 750 W. Studio indexe la famille Jazz_S et son mode électrique dans `public/irsap-collection-covers.json`. Cet index ne prouve pas le SKU, le prix ou l’image exacte de cette configuration. Ne pas fusionner Jazz et Jazz_S.
- **IRSAP Step E** : `public/irsap-verified-step-e.json` prouve les points de la fiche fabricant 250, 450 et 650 W. N’est pas un résultat 750 W. **Ares EIL053B01IR01NNN** : l’exemple exact Studio est 710 W **à ΔT50**, pas une puissance électrique. Pour Jazz_S Booster, 750 W peut désigner la résistance seule et non la soufflerie ou la puissance totale : séparer les bases.

## Tests réutilisables

Les témoins ci-dessus doivent servir de garde-fous du filtre, pas de résultats écrits en dur. Une requête ne doit pas obtenir une variante qui emprunte couleur, dimensions, pose, classe R ou watts à une autre variante. Trois assertions de bandes Vismara et deux assertions R10 exécutées sur les index du commit de production. Aucun accès aux données privées ni test Groq authentifié.
