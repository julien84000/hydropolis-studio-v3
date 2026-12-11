# Hydropolis Studio V11.64.137

## 41zero42
- Accueil visuel dans le catalogue : les 31 cartes reprennent l’ordre et la photo d'ambiance de [la page Collections](https://www.41zero42.com/it/collezioni/), optimisées en WebP et chargées à la demande. Les visuels d'ambiance ne valent pas photos des variantes.
- Le tarif de janvier 2027 compte 461 codes carrelage et décor (371 au m², 90 à la pièce). Le conditionnement est repris du tableau fabricant, et non déduit de la dimension du carreau. Les 31 fiches INFO TECH sont celles des collections exactes.
- Les prix sont injectés sur Render via ZERO42_TARIFF_2027_B64, lus seulement derrière authentification et jamais dans le bundle/manifest public, ni dans Git. Sans condition configurée, le catalogue est consultable mais aucun ajout au prix nul n'est possible. Ne pas ajouter le PDF source ni le fichier d’injection au dépôt.
- One/Two : avertissement pour la caisse MP41601 non remisable, coût et quantité à vérifier sur la commande (le transport n'est pas compris dans le total produit). Pas de taux d'achat appliqué sans instruction spécifique.
- Tests : node --test tests/41zero42.test.cjs. Navigateur : node tests/41zero42-browser.cjs (Playwright et Chromium requis).

## Carrodrain
- Accès direct depuis la marque, par galerie des gammes Essentials, Invisibles, Liquids et accessoires. Plages de recoupe Twiggi visibles. Le corps d’avaloir et le siphon de la version choisie sont dans le kit (pas de ligne obligatoire en double).
- 637 références exactes pour 13 modèles complets. Correction de la fusion de deux colonnes du tarif : Invisible Quattro 100 404803/404805 et Invisible Disco 125 405803/405805, identités LOW/PRO et fiches séparées. Pas de modification silencieuse des références dans les projets existants.
- Kerlox est consultable, mais ses accessoires ne sont pas ajoutés automatiquement. Tests : tests/v11.63.4-carrodrain-docs.test.js et tests/carrodrain-direct-browser.cjs.

## TDA
- Parcours pose → ouverture → cotes → collections → assemblage et options, avec bornes de chaque élément avant saisie.
- 233 assemblages conformes aux données du fabricant, 20 collections chiffrables. Prix et référence exacts par élément, aucun prix déduit des modèles voisins.
- Tests, sources et limites dans docs/reprise-tda-configurateur.md.
