# Configurateur Florim + CEDIT

Base : Hydropolis Studio V11.64.139. Navigation visuelle par effet ou par collection, filtres de marque, format, finition et référence. Les effectifs et médias viennent des pages françaises publiques du fabricant, et les 6 410 références et unités tarifaires des deux classeurs EUR 2027 transmis par Julien. Les photos de collection restent dans la galerie d’entrée, jamais en remplacement d’un visuel article. Les liens de collection sont nommés comme tels, pas comme fiches individuelles.

Les prix et remises négociées ne sont pas dans les données publiques ni dans Git. Avant activation en production, prévoir les paramètres serveur privés `FLORIM_TARIFF_2027_GZ_B64` (JSON par clé marque|référence, en centimes, gzip Base64) et `FLORIM_PURCHASE_DISCOUNTS` (base, exception). L’intégralité des références tarifaires doit être présente, sans rapprochement approximatif. La remise d’achat est appliquée à la collection exacte et sert seulement au coût d’achat et à la marge. Une remise explicitement réglée dans un projet reste prioritaire.

Le configurateur utilise les superficies d’emballage du classeur, sans arrondir d’abord le m² souhaité à l’unité supérieure. Pour les plaques en caisse, l’unité de conditionnement est distinguée de la caisse complète. Les frais du tarif séparé d’emballages ne sont pas ajoutés automatiquement : la sélection de l’emballage commercial et son éventuelle facturation restent à confirmer. Les références à minimum explicite sont bloquées en dessous de ce seuil. Les unités pièce, mètre linéaire et litre ne sont pas converties en m².

Pour les tests : `npm test` ; `node tests/florim-browser.cjs` avec Chromium Playwright. Les fixtures de tests n’emploient aucune condition commerciale réelle.

## Deuxième passe visuelle
- 5 839 visuels exacts, dont les 136 faces A/B/C/D d’I Filati. Deux références 120×280 et 120×240 identiques lient chaque ligne du PDF officiel à sa famille sur le site ; les quatre colonnes du PDF et noms de face des images permettent un rapprochement sans déduire le visuel de la finition.
- 162 références affichent un échantillon, une pastille, un profil ou un exemple de composition du catalogue avec lien à la page d’origine. 108 références affichent un aperçu de leur décor officiel et signalent que le format ou la finition sélectionnés ne sont pas représentés. Ces médias indicatifs ne sont pas importés comme photo exacte dans le projet ni le PDF client. 301 références restent sans illustration vérifiée.

## V11.64.141 : filtres techniques
Les filtres sont cumulables : format, épaisseur en millimètres, finition du tarif et classe R. Les classes sont attribuées uniquement si la référence exacte est accompagnée d’une classe explicite dans les tables officielles Florim et CEDIT ; l’étiquette « Grip » seule ne suffit pas. Le manifeste ne contient ni prix ni remises. Régénération : `python scripts/build-florim-slip-index.py CACHE_FABRICANT public`. 2 406 classes confirmées : 621 R9, 1 271 R10, 509 R11, 5 R12.

## V11.64.144 : disponibilité myFlorim
Le configurateur ouvre le portail professionnel avec la référence exacte et, pour les articles en m², la quantité réellement commandée affichée à côté du lien. Aucune connexion côté serveur, aucun cookie ou mot de passe, aucune mention de stock automatisée. La règle affichée sur myFlorim en décembre 2026 est reprise pour les formats métrés 6 mm sauf 60 × 120 : minimum de préparation de 15 jours ouvrés à compter de la confirmation de commande, sans transport. Un délai renseigné sur l’article ou saisi dans le devis garde la priorité. Les frais d’emballage préparés séparément ne sont pas inclus.
