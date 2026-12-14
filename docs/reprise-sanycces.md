# Sanycces : reprise de l'intégration

Branche de travail, non déployée. Le configurateur s'ouvre dans le catalogue normal après sélection de Sanycces (ou recherche « Sanycces… »). Le catalogue fabricant n'est téléchargé qu'à l'ouverture.

## Sources et signification des chiffres

- Index officiel des modèles : https://sanycces.es/en/products/. 262 cartes produit brutes ; une fiche sans libellé demeure à identifier. 259 images fabricant de modèle proviennent de leurs cartes (pas de promesse de correspondance à chaque finition). Le visuel Arc Compact publié sur le site porte le code différent WCM50140 ; il est écarté pour WCM50149. La carte officielle du long plateau Duna renvoie vers un fichier nommé « plateau rond » : visuel écarté.
- Variantes vérifiées, modèle et provenance explicites : Oasis 170 × 80 (BATHTUBS_E_2026.pdf p. 19), porte-savon Duna (BATH ACCESSORIES_E_2026.pdf p. 10), WC Arc Compact (SANITARY WARE _E_2026.pdf p. 22). Les pages mentionnées sont les numéros physiques PDF et non les folios des spreads.
- Les trois pièces jointes comprennent les familles accessoire, baignoire et sanitaire. Elles contiennent des prix imprimés, mais la base publique HT/TTC n'est pas confirmée dans la documentation exploitée. Aucun prix trouvé dans un autre catalogue n'est extrapolé, et aucune variante ne peut encore être ajoutée au devis.
- Le transfert mentionne quatre fichiers. Le quatrième n'a pas été obtenu de la source de transfert lors de cette reprise. Les catalogues techniques publics (https://sanycces.es/en/catalogs/) ne remplacent pas un tarif.

## Conditions d'achat

`sanycces-purchase-server.js` est à raccorder au calcul de marge côté serveur, sous les mêmes contrôles administrateur que les tarifs nets des autres marques. Ne publier ni montant, ni paramètre privé dans un fichier de données statique. Configuration serveur : `SANYCCES_DISCOUNT_PERCENT`, `SANYCCES_FRANCO_EUR`, `SANYCCES_FRANCO_BASIS` (public ou net, à confirmer), `SANYCCES_PORT_BELOW_FRANCO_EUR` (à confirmer). En l'absence de base ou port, le module répond « inconnu » (null), jamais zéro par défaut. Les paramètres réels ne sont pas inclus dans le dépôt. La marge/port du configurateur ne sont pas activés.

## Avant production

1. Vérifier les fichiers directs pour chaque référence/finition ; ne pas assimiler un lien Google Drive trouvé sur une page à son PDF validé. Les plans et notices sont distincts.
2. Finir le rapprochement des lignes tarifaires par référence, variante, unité, marché et HT/TTC (aucun montant inventé). Charger autres familles dès réception du tarif. Brancher l'ajout unitaire au devis et le dossier technique exact, refaire un test navigateur authentifié.
3. Raccorder le calcul d'achat serveur en évitant les états de marge fictifs, confirmer base du franco et port sous le seuil. Contrôler que les conditions d'achat ne sont visibles ni dans une réponse publique, ni dans les exports client.
