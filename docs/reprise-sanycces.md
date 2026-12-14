# Sanycces : reprise de l'intégration

Branche de travail, non déployée, réappliquée sur 0d6474d (V11.64.151). Les changements Clou ont été conservés. Le configurateur s'ouvre dans le catalogue normal après sélection de Sanycces (ou recherche « Sanycces… »). Le catalogue fabricant n'est téléchargé qu'à l'ouverture.

## Sources et signification des chiffres

- Index officiel des modèles : https://sanycces.es/en/products/. 262 cartes produit brutes ; une fiche sans libellé demeure à identifier. 259 images fabricant de modèle proviennent de leurs cartes (pas de promesse de correspondance à chaque finition). Le visuel Arc Compact publié sur le site porte le code différent WCM50140 ; il est écarté pour WCM50149. La carte officielle du long plateau Duna renvoie vers un fichier nommé « plateau rond » : visuel écarté.
- 101 variantes rapprochées : baignoires Oasis 170 et Ø130 (p. 19–20), Duna et Duna Ofuro (p. 34), Tempo (p. 49), Calma (p. 58), Arc (p. 62, 64, 66, 69) et Noa (p. 80) dans BATHTUBS_E_2026.pdf ; porte-savon Duna (BATH ACCESSORIES_E_2026.pdf p. 10) ; WC Arc Compact (SANITARY WARE _E_2026.pdf p. 22). Les choix natifs utilisent 11 matrices de variantes réelles, sans concaténation synthétique. Les pages mentionnées sont les numéros physiques PDF et non les folios des spreads.
- Les trois pièces jointes comprennent les familles accessoire, baignoire et sanitaire. Julien a confirmé que les prix fournis sont HT. Les 101 références vérifiées sont ajoutables telles quelles dans la pièce sélectionnée et l’interface ouvre le projet à la fin de l’ajout. Aucun prix trouvé dans un autre catalogue n’est extrapolé ; les articles sans tarif vérifié restent consultables.
- Le transfert mentionne quatre fichiers. Le quatrième n'a pas été obtenu de la source de transfert lors de cette reprise. Les catalogues techniques publics (https://sanycces.es/en/catalogs/) ne remplacent pas un tarif.

- 132 modèles ont au moins un lien de fiche/plan détecté sur leur page fabricant. Sur 240 pages interrogées durant la collecte, 104 n'ont pas répondu avant l'expiration ; les liens trouvés ne garantissent pas la validation individuelle du contenu PDF. 15 cartes proposent un lien vers le configurateur 3D lié par le fabricant. Pour les vasques Duna, Tempo et Oasis, les axes ont été relevés dans ces configurateurs ; sans tarifs vasques rapprochés, aucune combinaison de pied, vasque et perçage n'est générée localement.

## Conditions d'achat

`sanycces-purchase-server.js` est à raccorder au calcul de marge côté serveur, sous les mêmes contrôles administrateur que les tarifs nets des autres marques. Ne publier ni montant, ni paramètre privé dans un fichier de données statique. Configuration serveur : `SANYCCES_DISCOUNT_PERCENT`, `SANYCCES_FRANCO_EUR`, `SANYCCES_FRANCO_BASIS` (public ou net, à confirmer), `SANYCCES_PORT_BELOW_FRANCO_EUR` (à confirmer). En l'absence de base ou port, le module répond « inconnu » (null), jamais zéro par défaut. Les paramètres réels ne sont pas inclus dans le dépôt. La marge/port du configurateur ne sont pas activés.

## Avant production

1. Vérifier les fichiers directs pour chaque référence/finition ; ne pas assimiler un lien Google Drive trouvé sur une page à son PDF validé. Les plans et notices sont distincts.
2. Compléter le rapprochement des autres prix tarifaires par référence, variante et unité. Charger les autres familles dès réception du tarif à jour. Exécuter un contrôle navigateur sur un projet de test et sa présentation du devis ; les tests automatisés de sélection et de calcul HT sont passés.
3. Raccorder le calcul d'achat serveur en évitant les états de marge fictifs, confirmer base du franco et port sous le seuil. Contrôler que les conditions d'achat ne sont visibles ni dans une réponse publique, ni dans les exports client.

Exemple de validation : Arc Angolo 160 × 75, droite, blanc brillant → `BN158160075DWG`, 2 660 € HT, une unité. Noa Ø190 avec tablier, Elegance → `BN155D190EF`, 9 233 € HT. La TVA reste exclusivement traitée par le devis, et aucun supplément optionnel non sélectionné n’est ajouté.
