# Hotbath : photos issues du flux officiel

Le flux public du fabricant (https://hotbath.com/sitemap.xml?type=products) associe chaque référence fabricant à son image. Les deux affirmations « même modèle » et « finition exacte » sont traitées séparément. La collection et la référence du tarif restent inchangées.

Premier lot sur des modèles où l’index précédent ne proposait aucun bon candidat pour la collection : 52 images de variantes vérifiées sur 22 modèles. Correspondances établies avec le MPN publié, le nom de fichier et la référence tarifée, puis contrôle GET 200, type image, décodage PNG/JPEG/WebP et dimensions 600 × 600. Les SHA-256 et poids sont conservés dans le manifeste. Exemple : Cobber CB095-15 en AB, BCP, GN et MBP ; aucun média n’est repris pour CB095-18 sans sa propre preuve.

La nouvelle image ne remplace jamais une photo personnalisée ou déjà marquée en finition exacte dans un projet. Les photos exactes déjà validées par le configurateur restent prioritaires. Quand le modèle possède une photo vérifiée mais pas dans la finition demandée, elle reste indiquée comme illustration. Les plans et prix ne changent pas. Les anciens liens photo italiens qui répondent 404 ne sont pas déclarés rétablis. L’ensemble du catalogue Hotbath n’a pas été vérifié.

Vérifications : `node --test tests/hotbath-feed-media.test.js tests/hotbath-finish-media-2026.test.js tests/hotbath-official-product-pages-116463.test.js`. Le parcours Chromium `tests/hotbath-feed-media-browser.js` utilise via `HOTBATH_TEST_PHOTO` les octets du vrai PNG publié pour CB095-15.BCP lors du contrôle.
