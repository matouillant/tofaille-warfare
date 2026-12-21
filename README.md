# Tofaille Warfare — La bataille des Vosges

FPS 3D solo humoristique. Défends la ferme-auberge à coups de pommes de terre, tofailles, saucisson, munster, brimbelles et lard appât. Prototype V0.6.

## Jouer

[Ouvrir le jeu dans le navigateur](https://matouillant.github.io/tofaille-warfare/)

- PC : ZQSD / WASD ou flèches, souris pour viser, clic gauche pour lancer. Molette ou 1–8 pour changer d’objet. Maj : sprint ; espace : saut ; Ctrl : accroupissement ; Échap : pause.
- Mobile : joystick, zone de visée tactile, boutons sprint/saut/lancer et inventaire.

## V0.6
 
Les bûcherons casqués frappent fort à la hache et les chamois chargent à moins de 10 m. Les vagues comptent 7, 9, 11 adversaires et ainsi de suite. Les PV et les dégâts augmentent à chaque vague. Au-delà de 24 adversaires simultanés, les renforts entrent à chaque élimination.

Trois tartes aux brimbelles par carte rendent chacune jusqu’à 35 PV par proximité, sans dépasser 100. Elles reviennent après 30 s. Suis la flèche verte dès que tu es blessé.
 
Les adversaires arrivent de directions différentes à chaque partie. Les provisions changent de place dans leur secteur. Pour détourner un groupe, lance du lard derrière lui. À l’impact, les rivaux à moins de 18 m suivent l’odeur pendant 8 secondes. Le compteur affiche combien ont mordu à l’appât.

La ferme, la scierie et les crêtes ont chacune un sol distinct. La végétation comprend des touffes d’herbe et des buissons en 3D. Le cochon a été modélisé dans Blender.

Choisis une carte depuis le menu ou la pause. Changer de carte commence une nouvelle partie. Les lieux et altitudes sont fictifs.

- [La ferme-auberge](https://matouillant.github.io/tofaille-warfare/?carte=ferme) · prairie et salle de ferme
- [La scierie](https://matouillant.github.io/tofaille-warfare/?carte=scierie) · deux ponts, passage à gué et hangar
- [Les crêtes](https://matouillant.github.io/tofaille-warfare/?carte=cretes) · sentier balisé, vallon et col

Les emplacements ci-dessous concernent la ferme. Les indications du guide en jeu suivent la carte.

Départ avec les patates uniquement. Une arme grisée sert de balise. Sélectionne-la pour afficher une flèche et une distance. Ouvre le guide avec G ou via la pause. La collecte se fait par proximité.

| Arme | Dégâts | Effet et collecte |
| --- | --- | --- |
| Patate | 34 | Tir direct illimité |
| Tofailles | 65 | Ralentit sur 5 m pendant 6 s. Dans la ferme |
| Saucisson | 44 par passage | Traverse et revient. Clôture ouest |
| Munster | 24 sur les rivaux à l’impact | Nuage de 6 m pendant 8 s. 5, 8, 11, 14 PV perdus puis 3 de plus chaque seconde, toi inclus. Sors pour remettre le compteur à zéro. |
| Brimbelles | 12 par baie | Maintenir le tir. Buissons bleus |
| Lard | 15 | Appât sur 18 m et fumée sur 7 m pendant 8 s. Abattre un cochon et ramasser le lard |
| Pastille explosive du sapin | 135 | Rayon de 5,5 m après 1,2 s au sol. Cherche les bonbons verts au sud-ouest. |
| Mirabelle longue portée | 175 | 10 noyaux sur le râtelier à l’est. Clic droit, V ou bouton ×4 pour la lunette. |

La fumée empêche les nouveaux tirs à distance quand tu es dedans. Le cercle jaune estime le premier impact sur le décor sans prévoir les mouvements ennemis. Les ressources reviennent en 25 secondes de jeu, les cochons en 35 secondes. Chaque vague rend 20 PV.

Sur PC, choisir **Ultra PC** pour les ombres 4096 × 4096, le ciel HDR et les effets de lumière. Le jeu reste un prototype solo semi-réaliste. Le visage est une reconstruction 3D avec une texture adaptée par IA à partir de la photo fournie. Les mains restent stylisées.

## Sources et compilation

[Télécharger le jeu, ses sources et les ressources](Tofaille-Warfare-V0.6.zip)

Extraire l’archive, puis exécuter `npm ci` et `npm run dev` avec Node.js 24. Pour reconstruire le jeu, utiliser `npm run build`. GitHub Pages assemble le contenu de public et dist pour éviter de stocker les textures en double dans l’archive.

## Technique et licences

Babylon.js, TypeScript, Vite, WebGPU, WebGL 2 et Havok. Modèles et textures de [Poly Haven](https://polyhaven.com/license) sous CC0. Corps et animation de marche adaptés de [CesiumMan](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan) © 2017 Cesium sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modifications de la géométrie, des couleurs et de la vitesse de marche, ajout du visage, du chapeau vosgien et du gilet. Voir public/CREDITS.txt.

