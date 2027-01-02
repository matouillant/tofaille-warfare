# Tofaille Warfare — La bataille des Vosges

FPS 3D humoristique en solo ou de deux à quatre joueurs. Défends la ferme-auberge à coups de pommes de terre, tofailles, saucisson, munster, brimbelles et lard appât. Prototype V0.44.

## V0.44 • Équilibrage et fluidité

En solo à partir de la deuxième vague, les impacts reçus en 320 ms coûtent au plus 25 PV en Facile, 38 en Moyen et 54 en Difficile. Les arrivées sont échelonnées pendant les combats chargés. Les boss des petites cartes ont moins de vie et le temps de préparation des charges laisse une fenêtre pour esquiver.

Les rafales actualisent seulement le compteur de munitions. Les animations hors champ, les débris et la prédiction de chute coûtent moins cher sur les appareils limités. Le benchmark indique la seconde complète la plus lente et le nombre de secondes atteignant 40 FPS. Les mesures se font sur l’appareil qui lance le test.

## V0.42 • Les défis du massif

Sur les trois cartes solo, chaque vague ordinaire à partir de la deuxième propose un défi. La rotation dépend du lieu et saute les vagues de boss. La Cour débute avec la défense de la marmite, le Bief avec la revanche des bûcherons et le Col avec la ruée des chamois. Viennent ensuite la pénurie, la transhumance et l’écran de fumée. La météo reste fixe.

- Défends le repère bleu. Les cochons au collier bleu ont une jauge commune. Si la jauge tombe à zéro, tu peux encore survivre à la vague. Chaque défi réussi rapporte 8 PV et des points.
- En pénurie, commence avec six patates. Une fois le stock épuisé, deux reviennent après six secondes. Ramasse les armes du terrain entre les réapprovisionnements.
- Le Roi des Marcaires lance des meules et se protège derrière sa planche. Vise la tête ou contourne-le. Le Grand Bûcheron frappe le sol et fait tomber un sapin entre les lignes orange. Saute à la frappe et écarte-toi. Le Chamois légendaire accélère avec les blessures. Amène-le à charger un rocher. Les trois subissent 55 % de dégâts supplémentaires pendant leur récupération.

## Nouveautés de la V0.38 à la V0.41

- **Accueil et combat.** Les trois vignettes illustrées indiquent le terrain et le record. Un appui long sur une arme affiche sa fiche. Le viseur devient blanc à l’impact, doré pour un tir à la tête et rouge lors d’une élimination.
- **Paysages.** Le sentier est creusé d’ornières. La ferme accueille des poules et des bottes de foin, la scierie des arbres couchés. Les herbes du col réagissent davantage au vent. La profondeur de la brume et la densité du sous-bois dépendent du terrain et du matériel.
- **Personnages.** Le bûcheron marque un temps d’arrêt avant sa charge. Le sagard de la scierie lance du bois. Sur la Cour et le Bief, Mamie arrive à partir de la quatrième vague et rend jusqu’à 24 PV à un rival blessé à moins de 8 m. Profite de son temps de récupération de 5 s.
- **Survie solo.** Tu disposes de cinq secondes de répit. Le premier rival arrive face à toi si le terrain le permet. Sans autre arme à la onzième seconde, tu reçois une poêlée. Les autres rivaux arrivent à partir de la vingtième seconde. Après les vagues 1, 3, 5 et suivantes impaires, le jeu se met en pause pour te laisser choisir un bonus. Quand il reste moins de trois talents à apprendre, des suppléments cumulables complètent le choix. Le recommencement efface les bonus.
- **Carnet de recettes.** Dans Réglages et aide, retrouve les cinq combinaisons à découvrir en solo. Les recettes restent sur le navigateur. Les bonus et les effets supplémentaires des recettes sont réservés au solo.

## Jouer

[Ouvrir le jeu dans le navigateur](https://matouillant.github.io/tofaille-warfare/)

- PC : ZQSD / WASD ou flèches, souris pour viser, clic gauche pour lancer. Molette ou 1–8 pour changer d’objet. Maj : sprint ; espace : saut ; Ctrl : accroupissement ; Échap : pause.
- Mobile : le manche vient sous le pouce gauche ; poussé à fond vers l’avant, il fait courir. Le pouce droit vise, y compris sans lâcher le bouton de tir. Lancer la partie passe en plein écran, à l’horizontale si le téléphone le permet (iPhone : Partager, puis « Sur l’écran d’accueil »).
- Changer de carte ou quitter un salon garde le plein écran.
- Tir automatique au doigt, activé par défaut : l’arme part toute seule quand un adversaire est dans le viseur, sauf les armes en cloche. L’arme en main ne change jamais au ramassage : au doigt, un bouton « Équiper » apparaît à droite pendant douze secondes ; sur ordinateur, l’arme clignote dans la barre et sa touche la prend en main.
- Aide à la visée au doigt, forte par défaut : le regard ralentit sur un adversaire, glisse vers lui, et un tir droit qui passe à côté est corrigé de 4,5° au plus (2,5° en légère). Jamais à la souris, ni contre d’autres joueurs.
- Danger : un arc rouge montre d’où vient le coup, une flèche signale les adversaires proches et hors de vue, la touche X ou le bouton demi-tour fait face au plus pressant.
- Mini-carte orientée dans le sens du regard : adversaires en rouge, armes en jaune, tartes en rose, équipiers à leur couleur. En compétition, un adversaire n’y apparaît que juste après avoir tiré.
- Réglages : sensibilité de la visée, tir automatique, aide à la visée, commandes (deux pouces ou claw à trois doigts), voix, affichage des FPS.

## Fluidité et téléchargements

Le jeu ajuste automatiquement le rendu pour viser **au moins 40 images par seconde**, même en combat. Le résultat dépend de la puissance et de la température de l’appareil.

- Le chargement tient compte du matériel et mesure deux vues de la carte. Le jeu mémorise le palier atteint sur chaque carte.
- En partie, le jeu réduit les détails si la cadence reste sous 45 FPS. Sous 43,5 FPS sur mobile ou 42 FPS sur ordinateur, une seule mesure basse suffit tant que la cible est de 45 FPS. Il essaie ensuite de remonter si les combats laissent assez de marge.
- **Sur téléphone**, les 14 paliers vont de 0 à 13. À partir de quatre secondes de combat à 53 FPS ou plus, le jeu peut essayer le palier suivant. Si la cadence chute, il revient en arrière et attend au moins vingt secondes avant de retenter ce palier. Le délai augmente en cas d’échecs répétés. Le plafond de 60 FPS limite la chauffe.
- Les paliers 11 à 13 affinent l’image et maintiennent les modèles détaillés de végétation plus loin. La résolution interne reste limitée à 2,15 millions de pixels sur les grands écrans mobiles. Les changements de taille des ombres attendent une accalmie. En pause, **Réglages et aide** indique le palier et la résolution de rendu.
- **Sur ordinateur**, les 16 paliers combinent densité du décor, résolution et effets. La plus haute définition est réservée aux machines qui s’approchent de 60 FPS. Si le palier minimal reste trop lent, le jeu utilise le décor allégé au prochain chargement pendant une semaine.
- **Benchmark · 6 cartes**, dans **Réglages et aide** : 5 s de chauffe et 30 s de mesure par carte, hors chargements. Le banc relance la page, utilise 15 rivaux pilotés par l’IA, des explosions et la fumée du munster. La formation et la caméra suivent un cycle fixe, les comportements restent vivants. Le bilan local indique le palier choisi, les FPS, le débit des 1 % d’images les plus lentes, le 95e centile du temps par image et la part au-delà de 25 ms (tolérance de 0,5 ms). Garder la page visible, comparer les exports JSON après plusieurs passages, à froid puis à chaud. Une seule carte : `?libre&banc&carte=cour`, avec `&suite` pour poursuivre.
- **Modèles** : `scripts/vivants/alleger.mjs` produit les personnages (un squelette, un volume d’ombre) et leur version téléphone, dans `public/assets/vivants/leger`. `tests/v29.spec.ts` vérifie le budget de triangles d’une image de téléphone.
- **Cache** : chaque fichier est demandé avec l’empreinte de son contenu et gardé par le navigateur (`public/sw.js`). Une nouvelle version ne télécharge que ce qui a changé. Une carte déjà jouée se relance en solo sans réseau.

## Jouer à plusieurs

| Mode | Joueurs | Fin de partie |
| --- | --- | --- |
| Coop contre les vagues | 2 à 4 | Tous K.-O. en même temps |
| Duel | 2 | 3 minutes, ou premier à 10 éliminations |
| Chacun pour soi | 3 ou 4 | 5 minutes, ou premier à 10 |
| 2 contre 2 | 4 | 5 minutes, ou première équipe à 20 |

1. Dans l’onglet **Multijoueur**, écris ton nom, choisis la carte et touche **Créer un salon**.
2. **Inviter** envoie le lien. Les autres peuvent aussi saisir le code de cinq caractères et toucher **Rejoindre**.
3. Personne n’annonce le nombre de joueurs : le jeu proposé suit le nombre de présents. L’hôte choisit coop ou compétition, la difficulté, la fin de partie et, à quatre, 2 contre 2 ou chacun pour soi. En 2 contre 2, **Changer d’équipe** permet de choisir son camp.
4. Les invités touchent **Je suis prêt**, l’hôte touche **Lancer**. Échap met tout le monde en pause, et tous doivent reprendre.
5. À la fin, un tableau classe les joueurs : éliminations, morts, dégâts, précision, meilleure série. L’hôte peut alors changer de carte, de jeu ou de difficulté et relancer, sans que personne ne quitte le salon. Pendant une partie, il passe par la pause puis **Arrêter la partie et changer de jeu**.

Les joueurs partent loin les uns des autres : une vingtaine de mètres en coop, plus de soixante en compétition, à des endroits différents à chaque manche.

L’hôte peut quitter l’écran un moment pour envoyer le code : le salon l’attend, et les invités réessaient seuls pendant deux minutes.

En coop, les PNJ attaquent le joueur debout le plus proche, et les vagues grossissent à partir de trois joueurs. Les tirs entre alliés sont désactivés. Le munster reste toxique pour tous. Après un K.-O., tenez dix secondes pour que le joueur revienne avec 70 PV.

En compétition, chaque joueur commence avec 100 PV et les patates, sans ennemi contrôlé par le jeu. L’élimination revient au dernier adversaire qui a touché, même si le munster finit le travail. Sans adversaire en cause, le point va au camp d’en face, ou se perd en chacun pour soi. Après 3 secondes, tu reviens avec 100 PV et ton équipement. Si un joueur part, la partie continue tant qu’il reste deux camps.

L’hôte calcule les impacts, la vie, les ressources et les vagues. Son jeu doit rester à l’écran pendant la partie. Chacun peut être sur son propre réseau : box, 4G, entreprise. Les données de partie passent par un petit relais en ligne (dossier `relais/`, hébergé sur Vercel), qui ne conserve rien. S’il ne répond pas, le jeu essaie une liaison directe par WebRTC via PeerJS, que certains réseaux bloquent. Ni le micro ni la caméra ne servent. Une coupure de moins de 12 secondes, ou un passage du wifi à la 4G, n’interrompt pas la partie. La distance se voit le moins possible (`src/reseau.ts`) : tes tirs partent et marquent tout de suite chez toi, les autres se déplacent sans à-coups même quand les messages arrivent irrégulièrement, et l’hôte juge chaque tir sur ce que le tireur voyait à cet instant, jusqu’à 0,45 seconde en arrière. Les dégâts restent décidés par l’hôte. Au-delà de 280 ms d’aller-retour, l’invité voit « Connexion lente ». Partage le lien avec un joueur de confiance. La partie se termine en cas de déconnexion et il faut recréer un salon. Ce mode amical ne dispose pas de protection anti-triche.

## Survie et équipement

Choisis **Facile**, **Moyen** ou **Difficile** dans le menu. Le niveau change le nombre d’adversaires, leur résistance, leurs dégâts, leur vitesse et le multiplicateur de points. En coop, c’est celui de l’hôte.

Les vagues comptent 6, 7, 9 adversaires et ainsi de suite en Moyen. Chaque carte a sa propre population, et chaque vague en mélange le plus possible, au moins trois. Jamais plus de trois adversaires d’une même espèce autour d’un joueur : les suivants attendent leur tour ou vont vers un autre joueur.


| Adversaire | Comportement |
| --- | --- |
| Marcaire, lanceur de patates | Au contact, ou à distance |
| Bûcheron casqué | S’arrête avant de charger puis frappe à la hache |
| Sagard | Lance du bois à la scierie |
| Mamie vosgienne | Soigne ses alliés sur la Cour et le Bief |
| Traileur | Rapide, pique avec ses bâtons. Le dossard 24, barbu à casquette, court une fois par vague |
| Vététiste | Kamikaze : lâche les freins à 17 m, fonce sur le joueur et finit par terre, qu’il touche ou non. Un pas de côté au dernier moment l’évite et rapporte des points |
| Chamois, cerf, sanglier | Chargent tête baissée |
| Lynx | S’approche ramassé, puis bondit |
| Grand tétras | Arrive en vol et pique |

Chacun a sa résistance et sa vitesse. Du plus fragile au plus solide : tétras, chamois, traileur, vététiste, lynx, marcaire, lanceur, bûcheron, sanglier, cerf. Le traileur court près de deux fois plus vite que le bûcheron, de loin comme au contact.

À part le premier adversaire de la découverte en solo, les adversaires sortent de la forêt, remontent le sentier, poussent la porte d’un bâtiment ou descendent des arbres, par un ou deux, chaque groupe de son côté. Inutile de les chercher : ils partent à une trentaine de mètres, courent jusqu’à toi, et celui qui n’avance plus ressort de la forêt plus près. Quand il n’y a presque personne au contact, les suivants se pressent ; quand tu es encerclé, ils ralentissent. Un boss arrive toutes les 6, 5 ou 4 vagues selon la difficulté, avec sa barre de vie et sa garde de mignons : le même adversaire en miniature, plus rapide mais fragile. Il rappelle ses mignons aux deux tiers puis au tiers de sa vie ; le battre empêche les derniers d’entrer.

Chaque boss amène une escorte à son image : petit corps, grosse tête, et une couronne pour celle du Roi.

| Carte | Boss, dans l’ordre |
| --- | --- |
| Les trois | Le Roi de la Patate, géant couronné qui lance des salves de cinq patates, et ses mini-lanceurs |
| Ferme | Le Solitaire et ses marcassins, puis le Père Marcaire et ses mini-marcaires |
| Scierie | Le Patron et ses mini-bûcherons, puis le Dix-Cors et ses mini-cerfs |
| Crêtes | Le Roi des Crêtes et ses cabris, puis le Grippeminaud et ses mini-lynx |

### Zones d’impact et points

- Tête : dégâts × 2,2 (× 1,7 sur un boss). Corps : × 1. Bras, jambes et pattes : × 0,7.
- Chaque point de dégât rapporte un point, chaque adversaire éliminé une prime, plus élevée pour les espèces difficiles et les boss. Le tout est multiplié par la difficulté.
- Série : seuls comptent les adversaires éliminés coup sur coup, à moins de 5 secondes l’un de l’autre (un trait se vide sous le compteur). Tous les cinq, +25 PV ; tous les dix, les armes du sac sont aussi rechargées. Les enchaînements sont commentés à partir de cinq, puis tous les cinq (`src/commentaires.ts`).
- Le meilleur score de chaque carte est enregistré dans le navigateur et affiché dans le menu.

Trois tartes aux brimbelles par carte rendent chacune jusqu’à 35 PV par proximité, sans dépasser 100. Elles reviennent après 30 s. Suis la flèche verte dès que tu es blessé.

Les adversaires arrivent de directions différentes à chaque partie. Toutes les armes sont sur toutes les cartes, à des places tirées au hasard à chaque partie ; une arme ramassée revient ailleurs. Sur les grandes cartes, il y en a une vingtaine, jusqu’à plus de 70 mètres du centre. Les tartes restent dans leur secteur, sauf trois de plus sur les grandes cartes. Pour détourner un groupe, lance du lard derrière lui. À l’impact, les rivaux à moins de 18 m suivent l’odeur pendant 8 secondes. Le compteur affiche combien ont mordu à l’appât.

La ferme, la scierie et les crêtes ont chacune un sol distinct. La végétation comprend des touffes d’herbe et des buissons en 3D.

Choisis une carte depuis le menu ou la pause. Changer de carte commence une nouvelle partie. Les lieux et altitudes sont fictifs.

En solo, trois cartes ramassées d’une soixantaine de mètres, fermées par une clôture ou un murger. Les adversaires entrent par les brèches :

- [La cour](https://matouillant.github.io/tofaille-warfare/?carte=cour) · ferme-auberge, pré clos, piles de bois
- [Le bief](https://matouillant.github.io/tofaille-warfare/?carte=bief) · scierie, torrent et trois ponts
- [Le col](https://matouillant.github.io/tofaille-warfare/?carte=col) · croix du col, refuge et rochers

En multijoueur, les trois grandes cartes ouvertes :

- [La ferme-auberge](https://matouillant.github.io/tofaille-warfare/?carte=ferme) · prairie et salle de ferme
- [La scierie](https://matouillant.github.io/tofaille-warfare/?carte=scierie) · trois ponts, passage à gué et hangar
- [Les crêtes](https://matouillant.github.io/tofaille-warfare/?carte=cretes) · sentier balisé, vallon et col

`?libre&carte=ferme` permet de jouer seul sur une grande carte, pour les essais.

Départ avec les patates uniquement. La flèche mène à l’arme manquante la plus proche. Sélectionne une arme grisée pour qu’elle mène à celle-là. Ouvre le guide avec G ou via la pause. La collecte se fait par proximité.

| Arme | Dégâts | Effet et collecte |
| --- | --- | --- |
| Patate | 27 | Tir direct illimité |
| Tofailles | 65 | Ralentit sur 5 m pendant 6 s |
| Saucisson | 44 par passage | Traverse et revient |
| Munster | 24 sur les rivaux à l’impact | Nuage de 6 m pendant 8 s. 5, 8, 11, 14 PV perdus puis 3 de plus chaque seconde, toi inclus. Sors pour remettre le compteur à zéro. |
| Brimbelles | 12 par baie | Maintenir le tir. Buissons bleus |
| Lard | 15 | Appât sur 18 m et fumée sur 7 m pendant 8 s. Abattre un cochon et passer dessus pour prendre le lard |
| Pastille explosive du sapin | 135 | Rayon de 5,5 m après 1,2 s au sol. Bonbons verts. |
| Mirabelle longue portée | 175 | 10 noyaux sur un râtelier. Clic droit, V ou bouton ×4 pour la lunette. |

La fumée empêche les nouveaux tirs à distance quand tu es dedans. Le cercle jaune estime le premier impact sur le décor sans prévoir les mouvements ennemis. Les ressources reviennent en 25 secondes de jeu, les cochons en 35 secondes. Chaque vague rend 20 PV.

## Voix des personnages

Les six adversaires humains ont 107 cris et 39 répliques françaises. Parmi les phrases, 31 ont été écrites pour le jeu et générées à partir des cris de ces mêmes personnages. Les huit autres viennent des enregistrements déjà présents dans le dépôt. Certaines contiennent des insultes.

Dans **Réglages et aide**, choisis un personnage et appuie plusieurs fois sur **Cri** ou **Réplique** pour écouter ses différentes réactions. Le texte de la réplique apparaît sous les boutons. Le volume des voix et la fréquence des répliques en jeu sont mémorisés sur cet appareil.

- **Parfois** (par défaut) laisse au moins huit secondes entre la fin d’une phrase et la suivante.
- **Souvent** réduit cette pause à trois secondes.
- **Jamais** conserve les cris et retire les phrases pendant la partie.

Les phrases sont réservées aux ennemis proches, à 22 mètres maximum. Les réactions dépendent de la situation. Le traileur voit un ravitaillement dans le lard, le marcaire s’inquiète du fromage et la vététiste perd ses freins en pleine charge. Une phrase ne revient jamais deux fois de suite et reste indisponible pendant trente secondes. Les coups interrompent les provocations et la défaite prend la priorité sur les autres réactions.

## Rendu et sons

Tous les sons sont mis au même niveau par `scripts/vivants/volumes.py`, famille par famille, à relancer après tout ajout. Les cris de combat ressortent davantage que les provocations. Les bruitages baissent légèrement pendant un cri.

Sur un PC équipé d’une carte graphique dédiée, sélectionner **Ultra PC** dans **Réglages et aide**. Une carte d’ombre de 4 096 pixels suit le joueur partout dans la vallée. Le soleil est au même endroit dans le ciel, dans les reflets et pour les ombres. S’y ajoute une occlusion ambiante sur les appareils compatibles. Les modes allégés réduisent la résolution du rendu et les effets.

Les personnages et les animaux sont de vrais modèles 3D riggés, issus de la bibliothèque Microsoft Rocketbox : visages et vêtements en haute définition, relief et rugosité, trois nuances de tenue par rôle. La marche, la course et l’attente des humains viennent de captures de mouvement. L’allure suit la distance réellement parcourue, avec un fondu entre chaque animation. Les coups partent avant l’impact pour que la hache touche au moment des dégâts, le buste encaisse les tirs et les corps tombent en suivant la pente.

Le marcaire porte un feutre élargi, une moustache courbe liée au squelette et un gilet tacheté dont le motif suit les mouvements. Sur ordinateur, les visages proches clignent des yeux, réagissent aux impacts et articulent selon l’amplitude des cris. Le téléphone conserve le costume et une moustache simplifiée. Les gestes varient en amplitude et en rotation selon la provision et la vitesse de visée. Le départ du projectile reste au même instant.

Le chamois marche, trotte, galope en charge et donne un coup de tête. Le cochon fouille le sol, se promène et détale quand il est touché. Les doigts du joueur se referment sur chaque objet : `scripts/vivants/bras.py` les plie articulation par articulation jusqu’au contact.

Le cerf, le lynx, le sanglier, le tétras, le traileur et la vététiste suivent la même chaîne de fabrication. Les roues et le pédalier du VTT tournent avec la distance parcourue. Les animaux et le vélo épousent la pente, et leurs zones d’impact avec eux. `scripts/vivants/dossard24.py` habille le dossard 24 à partir du même modèle.

Les explosions combinent boule de feu, fumée, débris, onde de choc et trace au sol. Chaque impact dépend de la surface : bois, pierre, terre, eau, feuillage. Les cris d’animaux viennent d’enregistrements réels sous CC0, les voix sont synthétiques et les tirs sont synthétisés. Tous les sons sont placés dans l’espace.

### Décors

Les chemins reçoivent des gravillons en petits groupes, éclairés comme les rochers. Sur ordinateur, les racines sortent au pied des épicéas sur terrain peu pentu et la brume se concentre dans les combes. Les sols mélangent des textures à plusieurs échelles et projettent la roche sur les pentes abruptes. La lumière se réchauffe dans les prés et refroidit autour du torrent. L’option `?webgl` permet de démarrer directement sur WebGL 2 pour comparer les moteurs sur ordinateur.

- **Sapins** : les branches sont assemblées à partir de rameaux et d’écorce scannés. Trois arbres (vieux, forestier au tronc nu, jeune) existent en deux niveaux de détail et bougent avec le vent. Les pentes lointaines montrent les mêmes sapins, rendus une fois pour toutes sous le même soleil.
- **Torrent** : l’eau est claire sur les bords et plus sombre au milieu, au-dessus d’un lit de galets scanné. Le courant suit la profondeur, l’écume se forme derrière les rochers et la roue, et la surface reflète les berges.
- **Scierie, ferme-auberge, remise, ponts** : chaque planche, bloc de grès et rang de tuiles est modélisé. Les ombres de contact sont calculées à l’avance par lancer de rayons, donc visibles aussi sur mobile.
- **Balises** : poteaux de bois peints en rouge et blanc, panneaux de randonnée, cairns et croix du col.

`scripts/decor/construire.sh` reconstruit l’ensemble.

## Sources et compilation

Avec Node.js 24 et Git, lancer ces commandes depuis un terminal.

```sh
git clone https://github.com/matouillant/tofaille-warfare.git
cd tofaille-warfare
npm ci
npm run dev
```

Les modèles et textures sont versionnés dans `public/assets`. La compilation avec `npm run build` produit le site dans `dist`. Chaque mise à jour de `main` lance la compilation et les tests Chromium. GitHub Pages publie le résultat si ces étapes réussissent.

## Technique et licences

Babylon.js, TypeScript, Vite, WebGPU, WebGL 2 et Havok. Modèles et textures de [Poly Haven](https://polyhaven.com/license) sous CC0. Personnages, animaux et captures de mouvement adaptés de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) © 2020 Microsoft sous licence MIT. `scripts/vivants/construire.sh` les reconstruit avec Blender (module Python `bpy`), ainsi que les bruitages. Voir public/CREDITS.txt.

### Montage des cris

Les six banques mono `voix35_*.mp3` sont déjà mixées et versionnées. Le jeu charge une banque quand le personnage apparaît. Les durées et positions dans `src/reperes.json` sont en millisecondes. Le troisième nombre règle le gain de chaque extrait. Aucune synthèse vocale ne tourne en jeu.

Le remontage facultatif nécessite FFmpeg, NumPy, SciPy et les prises WAV originales privées. Pour chaque rôle, les trois sessions se nomment par exemple `marcaire.wav`, `marcaire2.wav` et `marcaire3.wav`. Dans `scripts/vivants/cris.json`, chaque découpe indique le numéro de session, le début et la fin en centièmes de seconde. Pour remplacer une prise, adapter ces repères puis lancer les deux commandes depuis la racine.

```sh
python scripts/vivants/voix.py .vivants/prises
python scripts/vivants/volumes.py
```

Publier ensemble les MP3, les découpes et les repères après écoute.

### Montage des répliques

Les banques mono `voix36_*.mp3` et leurs repères `src/repliques.json` sont directement utilisables. Le script `python scripts/vivants/repliques.py .vivants/dialogues` permet de refaire le montage avec les WAV privés des six sessions de dialogue, nommés par rôle (par exemple `vtt.wav`), NumPy, SciPy et FFmpeg. Les huit prises d’archives sont dans `scripts/vivants/enregistrements`. Le fichier `scripts/vivants/paroles.json` précise pour chaque phrase la situation, le texte, le nom de l’enregistrement d’archive ou une chaîne vide pour une création, et les intervalles en millisecondes.

## Tests

Après compilation, installer Chromium avec `npx playwright install chromium` puis lancer `npm test`. Les tests à deux et à quatre utilisent le relais du jeu, un serveur PeerJS et un relais TURN de test sur la boucle locale uniquement.
