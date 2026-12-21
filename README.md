# Tofaille Warfare — La bataille des Vosges

FPS 3D solo humoristique. Défends la ferme-auberge à coups de pommes de terre, tofailles, saucisson, munster, brimbelles et lard fumigène. Prototype V0.3.

## Jouer

[Ouvrir le jeu dans le navigateur](https://matouillant.github.io/tofaille-warfare/)

- PC : ZQSD / WASD ou flèches, souris pour viser, clic gauche pour lancer. Molette ou 1–6 pour changer d’objet. Maj : sprint ; espace : saut ; Ctrl : accroupissement ; Échap : pause.
- Mobile : joystick, zone de visée tactile, boutons sprint/saut/lancer et inventaire.

## V0.3

Départ avec les patates uniquement. Sélectionne une arme grisée pour la localiser. Ouvre le guide avec G ou depuis le menu pause. Approche-toi pour ramasser les ressources.

| Arme | Dégâts | Effet et collecte |
| --- | --- | --- |
| Patate | 34 | Tir direct illimité |
| Tofailles | 65 | Ralentit sur 5 m pendant 6 s. Dans la ferme |
| Saucisson | 44 par passage | Traverse et revient. Clôture ouest |
| Munster | 24 | Ralentit sur 6 m pendant 8 s. Est de la ferme |
| Brimbelles | 12 par baie | Maintenir le tir. Buissons bleus |
| Lard | 15 | Fumée sur 7 m pendant 8 s. Abattre un cochon et ramasser le lard |

Le cercle jaune estime le premier impact sur le décor. Les ressources reviennent en 25 secondes de jeu, les cochons en 35 secondes.

Sur PC, choisir **Ultra PC** pour les ombres 4096 × 4096, le ciel HDR et les effets de lumière. Le jeu reste un prototype solo semi-réaliste. Les visages et les mains sont stylisés.

## Sources et compilation

[Télécharger le jeu, ses sources et les ressources](Tofaille-Warfare-V0.3.zip)

Extraire l’archive, puis exécuter `npm ci` et `npm run dev` avec Node.js 24. Pour reconstruire le jeu, utiliser `npm run build`. GitHub Pages assemble le contenu de public et dist pour éviter de stocker les textures en double dans l’archive.

## Technique et licences

Babylon.js, TypeScript, Vite, WebGPU, WebGL 2 et Havok. Modèles et textures de [Poly Haven](https://polyhaven.com/license) sous CC0. Corps et animation de marche adaptés de [CesiumMan](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan) © 2017 Cesium sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modifications de la géométrie, des couleurs et de la vitesse de marche, ajout du visage et de la toque. Voir public/CREDITS.txt.
