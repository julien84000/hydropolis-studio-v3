# Treemme V11.64.133 — photos, rendus et dossiers

- Les 49 entrées du catalogue commencent par une carte. 35 photos officielles viennent des pages collection/famille, 9 sont des articles représentatifs de la marque, 5 sont des photos isolées du catalogue Treemme fourni pour les familles techniques qui n'ont pas de couverture site. Les cartes représentatives sont signalées ; aucune photo d'une collection différente.
- Les images du flux public officiel du configurateur ne sont exactes que pour le code produit publié, pas pour toutes les finitions que la scène 3D accepte. Association par code complet, pas par slug ou préfixe. Si un nom de fichier encode explicitement un autre SKU voisin, on ne l'utilise pas comme photo de la variante. Les images du même modèle qui ne représentent pas la finition sont signalées comme illustratives. Les manettes, longueurs, formes et variantes restent distinctes.
- Le sélecteur conserve la finition choisie pour la référence, le devis et les images enregistrées. Quand une scène officielle est attestée pour la composition et la finition, le lien ouvre le modèle chez Treemme ; le configurateur fabricant ne prend pas la finition par URL, donc le code de finition à sélectionner est affiché explicitement. Les pastilles éventuelles sont les échantillons officiels, pas des photos du robinet.
- Premier lot de captures 5mm : configurations officielles calculées par la scène Treemme en Chromium, WebGL SwiftShader. Vérifier la référence affichée, le code de matière, le GLB chargé, la fin de chargement des textures et exclure les captures vides ou identiques. Les WebP locaux sont identifiés comme rendus, non comme photos. L'original officiel par référence reste prioritaire s'il existe. Aucun travail 3D à chaud sur Render.
- Les fiches et notices supplémentaires pointent vers des URL PDF d'origine du fabricant en français, vérifiées par SKU et par signature PDF. Aucune copie PDF dans les assets publics. Les fichiers privés, fiches déjà rattachées, prix et compatibilités de corps restent inchangés. Le dossier technique hydrate aussi les anciennes lignes Treemme auxquelles il manquait une fiche.
- Passation : les variantes sont basées sur le flux public `https://configuratore.rubinetterie3m.it/products.php?v=202612&collection=&draft=`, les finitions sur `materials.php`. `scripts/build-treemme-media.cjs` réunit le flux, un audit de signatures HTTP, une table des modèles+finitions 3D, un manifeste de liens PDF et un éventuel lot de rendus. Les données publiées sont dans `public/treemme-collection-media.json` et `public/treemme-product-media.json.gz`. Une URL de registre ne prouve pas une capture de toutes les finitions : continuer les rendus et les fiches par lots vérifiés.

## 11.64.134 : visuel de finition dans le dossier client

Le sélecteur Treemme présente les finitions compatibles sous forme de boutons avec échantillons fabricant, sans utiliser ces échantillons comme photos produit. Les neuf références `RWIT 75C6 [BB, CC, CZ, DZ, HH, NF, NL, NN, SZ] 01` utilisent des rendus de la géométrie fabricant du mitigeur X-Change Mono 235. Source : [configurateur Treemme](https://configuratore.rubinetterie3m.it/?collection=x-change-mono&lang=fr&model=RWIT%2075C6%20CC%2001). Pour chaque fichier, le code intégral affiché par le configurateur et sa finition ont été vérifiés avant export en WebP.

Le projet et la présentation client prennent l’image du catalogue correspondant à la référence complète. Les anciennes lignes se corrigent au chargement, sans toucher à leur prix ni aux photos personnalisées. En l’absence de visuel exact, on n’affiche ni le visuel d’une autre finition ni une pastille à sa place. L’illustration d’un modèle avant le choix de la finition est conservée. Le corps d’encastrement reste une ligne distincte.

## 11.64.135 : Bliss et pastilles inox/PVD

Le tarif inox imprime six codes sans le préfixe `PVD`. Le sélecteur les associe aux mêmes échantillons fabricant, sans exiger la présence d'un lien 3D. Le code de commande, le tarif et la remise ne changent pas.

Pour le bec mural Bliss 176 `IT 1E63 … ZZ ZZ`, la photo inox fabricant est servie localement. Six images PVD sont rendues par Studio avec le [GLB public exact Treemme](https://configuratore.rubinetterie3m.it/models/IT1E63ISZZZZ.glb), les valeurs et textures du [nuancier 3D fabricant](https://configuratore.rubinetterie3m.it/materials.php) et une lumière studio. Elles portent la mention « Rendu 3D d’après le modèle et la finition Treemme », y compris dans la présentation client, et ne sont pas présentées comme des photographies. Le GLB et son lecteur ne sont pas chargés dans l’application. La variante HF n’est pas assimilée au bec standard.

## 11.64.136 : audit de tout Treemme, simulation et plans cotés

`node scripts/audit-treemme-media.cjs [rapport.json]` recense les 14 306 références des 49 collections et familles, en distinguant image de la référence, simulation éligible, illustration et absence de photo. Les champs non renseignés ne sont pas interprétés comme une indisponibilité chez Treemme.

Les photos recadrées viennent du catalogue fabricant fourni. Une référence avec la mauvaise manette (ex. Romantica VE au lieu de PV) ne confirme pas un visuel. Les photos groupées K_ et R_ de Kea illustrent seulement la forme et la famille de manette (marbre ou cristal) ; elles ne sont ni simulées ni copiées dans la présentation client comme si elles montraient la finition sélectionnée. À défaut de photo, on peut afficher un plan coté, identifié comme tel.

« Simuler la finition » n’est proposé que pour une photo vérifiée du même modèle (montage, dimensions et manette inchangés), avec une couleur extraite du nuancier public du configurateur Treemme. Le résultat est facultatif et réversible, indiqué « Simulation de finition · rendu indicatif non contractuel ». Les photos exactes et personnalisées sont prioritaires. Le simulateur reprend le détourage Hotbath, refuse les images sur lesquelles il ne peut pas isoler le produit et ne reçoit qu’une référence catalogue, jamais une URL. Les rendus sont calculés un par un et mis en cache dans une taille limitée.

L’export technique utilise désormais les champs `drawings` du manifeste et les recadrages statiques WebP du catalogue. Ce sont des plans cotés, pas des fiches complètes. Les fiches fabricant et notices existantes ainsi que les plans ajoutés manuellement sont conservés. Les images rangées dans les packs ne contiennent ni tableau de prix ni pages entières du catalogue.

Les cinq références de pièces de rechange 8200 illustrées seulement par un pictogramme constructeur sont signalées comme telles et sans simulation. La ligne importée `ITRTBR394SZ64` est isolée : la page 615 imprime `IT RTBR 394 SZ` puis le prix 640,00 €, pas un suffixe « 64 ». Ne pas associer un visuel de substitution à ce code ni modifier ce tarif dans cette mise à jour des médias.

## 11.64.236 : rendus directs Bliss

Les six finitions PVD de chacun des modèles `RWIT1E60…50` (Bliss 219), `RWIT1E52…50` et `RWIT1E40…01` utilisent des captures du configurateur officiel, pas une recoloration. Modèle, matière et référence affichée ont été rapprochés du catalogue avant export, puis les six images distinctes par modèle ont été enregistrées en WebP. Les originaux inox sont conservés. Prix, corps, plans et documents restent inchangés. Le rendu suit la référence dans le projet et les exports ; le bouton de simulation reste réservé aux autres photos compatibles.

## 11.64.237 : toutes les variantes PVD Bliss avec modèle 3D référencé

Les 102 rendus suivants couvrent 17 modèles supplémentaires en six PVD. Avec le lot précédent, les 120 combinaisons PVD Bliss ayant un lien 3D exact dans Studio montrent le rendu correspondant. Le relevé n'inclut pas les références auxquelles aucun modèle 3D n'a encore été rapproché. Les images déjà exactes et les données de chiffrage sont conservées.

`scripts/capture-treemme-official.cjs` est une aide hors production, avec Playwright et Sharp installés dans un environnement de travail distinct ; Studio ne les installe pas au démarrage. Utiliser `--audit` sans navigateur, puis `--collection <nom> --limit <1–30> --out <dossier>` pour un lot. Le rendu est contrôlé sur le modèle/les options et le code produit affiché avant d'être sauvegardé. Vérifier visuellement les produits du lot puis utiliser `--apply --out <dossier>` pour incorporer les seuls rendus toujours compatibles avec le catalogue courant. Contrôler le diff, tester et déployer par lot. Un accès limité par le fabricant arrête la collecte ; aucun contournement.

## 11.64.238 : premiers rendus 5mm

44 rendus fabricant supplémentaires pour huit modèles 5mm. Les photos exactes existantes ont priorité. Les rendus des variantes chocolat/champagne IT 2515 et de six PVD pour plusieurs modèles ont été rattachés par référence intégrale ; exemple RWIT 2551 03 10, total de 1 583 € HT avec son corps RWIT 2551 ZZ 11, sans modification de tarif.

### V11.64.239 : deuxième lot 5mm

164 rendus fabricant supplémentaires, 28 modèles. Les fichiers proviennent du
visualiseur officiel et ne sont ajoutés que lorsque le modèle, la finition et
la référence complète concordent avec le catalogue en vigueur. Les éléments
générés sont stockés dans les packs WebP existants ; le chargeur contrôle leurs
empreintes avant de les installer. Les fichiers déjà disponibles, références,
prix et corps d'encastrement restent inchangés. Les 12 rendus rejetés des deux
configurations IT6577 ne sont pas inclus.

### V11.64.240 : troisième lot 5mm

102 rendus fabricant supplémentaires pour 17 modèles de mitigeurs et
thermostatiques. Vérification du modèle et du code complet dans le
configurateur officiel, puis vérification des octets après reconstitution
des packs. Exemple : RWIT 28C2 03 03 et RWIT 28C2 04 03, 896 € HT
avec le corps RWIT 22A2 ZZ 01. Aucun prix, lien de corps ou projet modifié.

### V11.64.241 : quatrième lot 5mm

150 rendus officiels supplémentaires pour 25 modèles : thermostatiques,
mitigeurs, douches et accessoires. Vérifiés par le code produit intégral,
la finition et le modèle figurant dans le visualiseur. Exemple : RWIT 7286
03 85 et RWIT 7286 04 85 restent à 551 € HT avec RWIT 7286 ZZ 70.
Les variantes de deux modèles qui n'ont pas affiché de combinaison
vérifiable dans le visualiseur restent hors du lot, de même qu'IT6577.

### V11.64.242 : premiers rendus 3.6 et 3.6+

138 rendus fabricant supplémentaires pour 23 modèles, capturés seulement après
confirmation du modèle, de la finition et de la référence produit complète.
Exemple RWIT 3DA5 03 41 et RWIT 3DA5 04 41 : 1 085 € HT avec le corps
RWIT 51A5 ZZ 01. Les références, le chiffrage et les documents restent inchangés.

### V11.64.243 : deuxième lot 3.6 et 3.6+
72 rendus fabricant supplémentaires pour 12 modèles indexés. Après ce lot, 245
références ont un visuel exact dans cette famille selon le catalogue et ses liens
actuels. Le cheminement du devis, les références et les prix sont inchangés.

### V11.64.244 : Hedó
243 rendus officiels supplémentaires pour 27 modèles. L'audit du catalogue
Hedó compte désormais 270 références avec un visuel de finition exact.
Les prix, les références et les corps d'encastrement restent inchangés.

### V11.64.245 : premier lot Appia
207 rendus fabricant supplémentaires pour 23 modèles. L'audit identifie
235 références avec un visuel de finition exact et 45 variantes à contrôler.
Les prix, références et liens vers les corps d'encastrement restent inchangés.

### V11.64.246 : Appia, complément
45 rendus fabricant supplémentaires pour cinq modèles de douche. L'audit
du catalogue Appia compte désormais 280 références avec un visuel de finition
exact et aucun candidat restant. Les prix et les références sont inchangés.

### V11.64.247 : premier lot X-Change
144 rendus fabricant supplémentaires pour 18 modèles. 163 références ont
désormais un rendu exact ; huit variantes d'un modèle et une référence sans
modèle confirmé restent à contrôler. Les prix et références sont inchangés.

### V11.64.248 : Watt et complément X-Change
130 rendus Watt sur 13 modèles et huit rendus X-Change sur un modèle de
plus. Watt compte 143 références avec un visuel exact, X-Change 171.
La manette de rechange RWIT 22A2 NL 90 reste sans visuel exact confirmé.
Les prix, références et liens vers les corps d'encastrement sont inchangés.

### V11.64.249 : premier lot TAG# Tonda
156 rendus officiels supplémentaires pour 13 modèles. 175 références ont
maintenant un rendu exact ; douze finitions d'un modèle restent à vérifier.
Les prix, références et liens vers les corps d'encastrement sont inchangés.

### V11.64.250 : TAG# Filo et complément Tonda
72 rendus supplémentaires : 60 sur cinq modèles Filo, 12 sur un modèle
Tonda. Les 65 références Filo et 187 Tonda ont un visuel exact dans
le catalogue. Le découpage des fichiers accepte désormais les parties
numérotées jusqu'à 999 ; les contrôles d'intégrité sont inchangés.

### V11.64.251 · TAG# Quadra
120 rendus officiels contrôlés, par finition et référence complète, sur 10 modèles. Le catalogue Quadra atteint 130 références illustrées exactement, sans référence restante à rapprocher dans cet audit. Les tarifs et références sont inchangés.

### V11.64.252 · W-Smart
49 rendus officiels contrôlés, par finition et référence complète, sur 5 modèles. W-Smart compte 55 références illustrées exactement. Pour 11 références, aucune association officielle n’a été confirmée : elles ne reçoivent pas de rendu de substitution présenté comme exact. Aucun changement de prix ni de référence.

### V11.64.253 · Band
60 rendus fabricant supplémentaires contrôlés pour dix modèles. Band compte 73 références au visuel exact. Pour les 18 références sans source vérifiée, une photo d'une autre finition n'est pas considérée comme exacte. Tarifs et références inchangés.

### V11.64.254 · W-Touch
110 rendus officiels contrôlés, par finition et référence complète, sur 11 modèles. W-Touch totalise 122 références au visuel exact. Pour les 10 références sans source vérifiée, aucun rendu d'une finition voisine n'est annoncé comme exact. Tarifs, corps compatibles et références inchangés.
