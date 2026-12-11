# Configurateur Florim + CEDIT

Base : Hydropolis Studio V11.64.139. Navigation visuelle par effet ou par collection, filtres de marque, format, finition et référence. Les effectifs et médias viennent des pages françaises publiques du fabricant, et les 6 410 références et unités tarifaires des deux classeurs EUR 2027 transmis par Julien. Les photos de collection restent dans la galerie d’entrée, jamais en remplacement d’un visuel article. Les liens de collection sont nommés comme tels, pas comme fiches individuelles.

Les prix et remises négociées ne sont pas dans les données publiques ni dans Git. Avant activation en production, prévoir les paramètres serveur privés `FLORIM_TARIFF_2027_GZ_B64` (JSON par clé marque|référence, en centimes, gzip Base64) et `FLORIM_PURCHASE_DISCOUNTS` (base, exception). L’intégralité des références tarifaires doit être présente, sans rapprochement approximatif. La remise d’achat est appliquée à la collection exacte et sert seulement au coût d’achat et à la marge. Une remise explicitement réglée dans un projet reste prioritaire.

Le configurateur utilise les superficies d’emballage du classeur, sans arrondir d’abord le m² souhaité à l’unité supérieure. Pour les plaques en caisse, l’unité de conditionnement est distinguée de la caisse complète. Les frais du tarif séparé d’emballages ne sont pas ajoutés automatiquement : la sélection de l’emballage commercial et son éventuelle facturation restent à confirmer. Les références à minimum explicite sont bloquées en dessous de ce seuil. Les unités pièce, mètre linéaire et litre ne sont pas converties en m².

Pour les tests : `npm test` ; `node tests/florim-browser.cjs` avec Chromium Playwright. Les fixtures de tests n’emploient aucune condition commerciale réelle.
