# Documents techniques · 11.64.98

- Projet par pièce : distinguer plan coté, fiche produit, notice de pose. Conserver les choix et les fichiers manuels. Les plans Vismara sont sélectionnables individuellement.
- Dossier client : afficher tous les feuillets des notices sélectionnées et des PDF joints manuellement. Signaler les références non rendues au lieu de laisser passer un export incomplet. Les fichiers sources restent accessibles depuis le projet.
- Sbordoni : générer les aperçus depuis les PDF locaux indexés. Les PDF privés restent soumis au contrôle d’accès du projet.
- Vismaravetro : partir du plan d’implantation et des cotes de chaque modèle, sans utiliser une page de prix comme annexe. Les aperçus locaux sont générés par scripts/build-vismara-technical-previews.py à partir du tarif officiel FR 2027 rév. 1.1 ; les 125 pages techniques ont été contrôlées par l’index et le texte du PDF. Le tarif, la référence et les dimensions de paramétrage ne changent pas.
- Coalbrook : récupérer les PDF de l’index officiel existant par référence, ou à défaut par modèle de base ; distinguer la portée. Les numéros de pages du tarif restent informatifs quand aucun document individuel n’a été vérifié.

Vérifications : npm run build et tests/technical-documents-browser.js. Le test navigateur utilise le vrai rendu Sbordoni et simule le serveur distant Hidrobox (notice 12 pages) pour vérifier la pagination et l’interruption sur document illisible.
