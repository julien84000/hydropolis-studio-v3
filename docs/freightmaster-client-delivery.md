# FreightMaster — livraison client Hydropolis
Branche dédiée à partir de main V11.64.153. Ne pas mélanger avec le port fournisseur.
- Render : ajouter FREIGHTMASTER_API_KEY (clé fm_test_ pour coter) dans Environment, jamais dans GitHub ou le navigateur. FREIGHTMASTER_WAREHOUSE_POSTAL_CODE facultatif, 5 chiffres.
- Dans Marge > Frais de port HT : Calculer la livraison client. France uniquement dans cette première version. Saisir les palettes réellement emballées (quantité/dimensions/poids brut par unité). Le code postal de destination peut être repris du lieu du projet, à confirmer. Aucune adresse de rue ni identité n'est transmise.
- Cotation POST /quotes uniquement, sans réservation. Le prix FreightMaster n'est pas le tarif contractuel GEODIS ; saisir ce dernier si connu. Le hayon est généralement non chiffré : supplément confirmé obligatoire avant application sauf mention explicite tail_lift_included.
- Appliquer au devis remplace uniquement shippingFee après confirmation ; le port fournisseur reste inchangé. Le devis existant affiche les frais de port. Cotations valables 24 h, à recoter lors de la commande. Aucun calcul de conditionnement automatique ni couverture des colis, affrètements, livraison à l'étage ou marchandises fragiles garantie. Confirmer les conditions avec le transporteur.
- Documentation : https://freightmaster.fr/api/reference ; https://freightmaster.fr/api/demarrage
- Test ciblé : node --test tests/freightmaster.test.cjs ; test navigateur et appel réel à faire avec une clé de compte.
