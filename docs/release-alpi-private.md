# Alpi : publication sans données commerciales dans Git

Ce changement ajoute le configurateur et les plans Alpi sans déposer la nouvelle grille, les conditions commerciales ou la pièce jointe d’import dans Git. Le catalogue historique existant reste disponible si la grille privée n’a pas encore été activée.

## Activation après déploiement
1. Ouvrir Studio avec un compte administrateur sur l’instance qui dispose du stockage persistant. Le contrôle `Importer le tarif Alpi` apparaît près de la déconnexion.
2. Choisir le fichier d’import privé `.gz` fourni au propriétaire (ni PDF original, ni archive de code). L’archive valide contient le catalogue et la règle de port. L’activation remplace ensemble les deux données, ne recalcule pas les devis enregistrés et peut être renouvelée en important la version antérieure.
3. Vérifier la notification donnant le nombre de références puis ouvrir Alpi dans le catalogue. En cas d’archive invalide ou d’échec de stockage, l’ancien tarif n’est pas écrasé.

## Cloisonnement
- Le tarif importé est stocké dans un schéma PostgreSQL privé et une table avec RLS. L’écriture est réservée à l’administrateur Studio. La lecture exige une session Studio active ; les réponses sont marquées privées, sans cache. Pas de tarif privé dans les ressources statiques, le manifeste ou le cache hors connexion.
- Les plans publics du fabricant ont un aperçu local avec lien d’origine. Ils ne sont jamais ajoutés au dossier par défaut. Les illustrations du catalogue sans finition exacte ne se substituent pas aux photos certifiées.
- Les documents, les illustrations et le code peuvent être relus sur la branche publique. Ne jamais déposer d’archive tarifaire privée, de PDF fournisseur remis par un client ni de conditions d’achat dans cette branche ou dans un commentaire.

## Vérification
`npm run build` inclut les contrôles d’import et de permissions de l’API (non connecté, utilisateur, administrateur). Le test local de bout en bout utilise un projet isolé, jamais les dossiers de production.
