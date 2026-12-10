# Hydropolis Studio V11.64.126

- Présentation client : plus d'annexes techniques ni d'anciennes cases d'inclusion. Les liens visiteurs vers les documents fabricants et l'import d'un PDF par article subsistent dans le projet.
- Dossier technique : inclut toutes les lignes produit réellement ajoutées (y compris les articles libres et ceux masqués dans la présentation), avec références, finitions et quantités, sans prix. Plans, fiches et notices disponibles sont intégrés sans sélection ; les absences sont explicites, et le sommaire est téléchargeable même si aucun document n’est disponible.
- Les index locaux officiels pour Catalano et Alpi sont chargés à l’export, sans modifier le projet enregistré. Les PDF sont assemblés localement dans le navigateur ; l'authentification des pièces jointes privées est inchangée.
- Tests : `RENDER=true NODE_ENV=production npm run build` et `tests/dossier-technique-browser.cjs` (Chromium, projet isolé, PDF fabricant et pièces jointes de test).
- Premier lot de vraies fiches Catalano : 35 PDF fabricant distincts associés à 114 références vérifiées. Les pages du catalogue général ne sont pas utilisées comme fiches produit.
- Inventaire de départ : `node scripts/audit-catalogue-technical-sheets.cjs sortie.csv`. Le manifeste statique compte 109 522 couples marque/référence ; le rapport distingue fiche indexée, lien candidat, plan ou notice seulement, et absence dans l’index. Ce n’est pas un verdict sur la disponibilité réelle auprès du fabricant ; les configurateurs chargés hors manifeste sont à auditer séparément.
