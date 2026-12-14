# Sanycces : options illustrées et devis

Branche isolée ; aucun déploiement. L'entrée est le configurateur Sanycces existant.

- **Oasis Semitotem** : 36 lignes du PDF `BASINS_E_2026.pdf`, page physique 53 (folios 104–105). Choix de la vasque, du semi-piédestal et des accessoires. Perçage seulement avec `SPILVWM` ou `SPILVCMA`. Les ColorMateria demandent une référence RAL/NCS.
- **Calma** : 15 lignes du PDF fourni `BATHTUBS_E_2026.pdf`, page physique 58 (folios 114–115). Le tarif précise que la baignoire nécessite obligatoirement un socle ou des pieds ; le siphon apparent `BNACC154` est réservé aux pieds noirs. Une seule variante de support est sélectionnable. La bonde click-clack est incluse et n'est pas ajoutée une deuxième fois.
- Les miniatures Oasis sont celles du PDF tarifaire. Pour Calma, elles proviennent de son configurateur 3D officiel (socles, pieds et accessoires) ou de la fiche du siphon. La vignette générique du socle montre sa forme pour l'iroko, pas un échantillon de finition ; le fichier nommé oak.png par le fabricant n'a pas été utilisé pour représenter l'iroko. Les deux blancs et le RAL/NCS ne sont pas simulés comme des couleurs exactes.
- L'ajout d'une configuration construit la vasque/baignoire et ses options, avec des lignes séparées liées au produit parent dans la même pièce, puis effectue un seul enregistrement. Chaque montant et miniature est attaché à sa référence. Rien n'est ajouté si un élément ne peut être construit. Aucun prix d'achat n'est intégré.

## Contrôles

- Oasis blanc mat + semi-piédestal blanc mat + perçage + plateau liège : 770 + 1 045 + 73 + 55 = **1 943 € HT**. Les options non sélectionnées ne pénètrent pas le devis.
- Calma blanc brillant + pieds noirs + siphon apparent : 2 888 + 715 + 165 = **3 768 € HT**. Sans support, ou avec siphon apparent et socle, le parcours ne peut pas ajouter la composition.
- `node --test tests/sanycces-options.test.js`.
- Sous-agent : les 5 tests ciblés passent. Le Chromium de cet exécuteur ne peut pas créer son profil temporaire (lecture seule). Le test Chromium 1440/390 px d'Oasis réalisé séparément par le parent confirmait les 4 images, les règles de sélection et les 4 lignes transmises. Pour Calma, reproduire le scénario ci-dessus et vérifier après sauvegarde/rechargement.

## Non intégré

Traitement antidérapant Sanygrip et autres options hors des références illustrées : ne pas extrapoler une miniature ni un prix. Les autres modèles gardent leur fonctionnement initial tant qu'une table de références et de compatibilités n'est pas vérifiée. Le configurateur 3D externe reste facultatif et n'envoie aucune demande depuis Studio.
