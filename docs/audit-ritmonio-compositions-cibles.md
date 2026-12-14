# Ritmonio : contrôler le montage avant de chiffrer

Lot du 14 décembre 2026. **Quatre témoins contrôlés auprès de Ritmonio**. Ils ne valident pas les 2 992 lignes repérées comme compositions à contrôler. Les codes ci-dessous sont ceux des composants ou des **modèles de base**, pas une déclaration de compatibilité pour chaque finition du tarif Studio. Aucun prix déduit des pages.

| Modèle / référence visible | Corps séparé | Ce qui doit rester distinct dans Studio |
| --- | --- | --- |
| [Diametro35 Impronte PR51FN201, montage témoin PR51MC103](https://www.ritmonio.it/it/bath-shower/prodotto/?code=069932_PR51FN201%2BE0BA0143%2BPR51MC103&family=69928) | `E0BA0143` | Une sortie, douche/lavabo. La façade est vendue sans commande ; le montage illustré est avec `PR51MC103`, dans la famille de commandes `PR51MC10x`. Corps et commande à sélectionner séparément. |
| [Diametro35 E0BA0183E](https://www.ritmonio.it/it/bath-shower/prodotto/?code=013954_E0BA0183E%2BPM0030G&family=5) | `PM0030G` | Thermostatique une sortie ; un robinet d’arrêt est requis pour son fonctionnement, sans prétendre qu’il est fourni. |
| [Diametro35 E0BA0187E](https://www.ritmonio.it/it/bath-shower/prodotto/?code=013954_E0BA0187E%2BPM0030M&family=5) | `PM0030M` | Thermostatique quatre sorties indépendantes et réglage de débit. Ne pas substituer le corps à une sortie. |
| [Diametro35 Inox E0BA0468EC](https://www.ritmonio.it/it/bath-shower/prodotto/?code=017873_E0BA0468ECINOX%2BPM0020L&family=13207) | `PM0020L` | Pour bain, deux/trois sorties et inverseur rotatif, avec bec 200 mm. Levier ou commande ne doivent pas être déduits d’un modèle extérieur similaire ; le fabricant propose aussi une variante de levier non moleté. |

**Contrôles de recherche :** exclure E0BA0183E d’une recherche exigeant quatre sorties ; ne pas présenter PR51FN201 comme un robinet autonome ; ne pas compter la [patte de fixation 7Z0007](https://www.ritmonio.it/it/bath-shower/prodotto/?code=098831_7Z0007&family=98830) comme un corps d’encastrement, même si sa liste de compatibilités cite PR51FN201. Les mécanismes ne portent pas les attributs visuels de la façade. Garder séparés le nombre de sorties, le corps requis, la commande, la finition et la preuve de compatibilité.


## Jointure de l’index Impronte sur le registre Studio

L’[index fabricant Diametro35 Impronte](https://www.ritmonio.it/en/bath-shower/bath/diametro35-impronte/) fournit 231 entrées, dont **229 compositions**. Le [CSV des compositions et sources](audit-ledger/ritmonio-impronte-compositions.csv) les rapproche par égalité exacte du premier composant et de la collection, avec le catalogue tarifaire Studio. **48 des 52 premiers composants distincts correspondent à 753 lignes Studio**, toutes déjà signalées à vérifier, sur les 1 201 lignes de la collection. Les quatre premiers composants sans égalité dans cette collection restent hors rapprochement, même si d’autres collections peuvent les référencer. Aucun code complet de composition ne correspond à un SKU complet dans les 1 201 lignes de la collection. La colonne du nombre de déclinaisons Studio est répétée par composition : ne pas la sommer.

- **432 lignes (27 bases)** : les compositions observées donnent un seul code PM/E0BA candidat. Vérifier sa fonction et la configuration réellement choisie avant de le chiffrer.
- **32 lignes (2 bases)** : `PR51AR201` et `PR51AR202` ont deux corps publiés. Le [PM0000G](https://www.ritmonio.it/it/bath-shower/prodotto/?code=098831_PM0000G&family=98830) a la sortie d’eau à gauche ; le [PM0000H](https://www.ritmonio.it/it/bath-shower/prodotto/?code=098831_PM0000H&family=98830) a la sortie au centre. Les deux fiches du fabricant signalent les mêmes deux bases Impronte ainsi que les bases `AK201` et `AK202` de Diametro35 S, Cross et Elegance. Jointure stricte collection + base : **100 lignes** au total sur ces quatre gammes (32 Impronte, 4 S, 32 Cross, 32 Elegance). Ne pas additionner ces 100 aux 753 ; les 32 Impronte sont communes. La finition et le seul nombre de trous ne choisissent pas la position de sortie.
- **289 lignes (19 bases)** : les montages observés n’ont pas de composant PM/E0BA après la base. Cela indique uniquement l’absence d’un tel code dans cet index, pas qu’un corps d’encastrement ne sera jamais nécessaire.

Le relevé qualifie **la piste d’assemblage**, pas les finitions, le stock ou le prix. Le compteur global de preuve par article demeure inchangé.
